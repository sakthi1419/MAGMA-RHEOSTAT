/**
 * Modular, reusable simulation logic for Magma Rheostat's core mechanics:
 *  - Basalt-crust rheostat (crust thickness dynamically modulates heat transfer)
 *  - Coil resistance (derived from crust, rheostat, and valve state)
 *  - Conveyor speed control (moves ingots along the conduit deck)
 *  - Delayed shadow (time-lagged thermal & position echo)
 *  - Cycling vents (autonomous phase timers: idle -> warning -> active -> cooldown)
 */

export function createMechanicsState(level, startX = 400) {
  return {
    elapsed: 0,
    rheostat: 45,
    temperature: level.ambientHeat,
    crustThickness: 0.65, // 0 (thin/molten) .. 1 (thick/insulated)
    coilResistance: level.baseResistance || 40,
    conveyorSpeed: 40,
    conveyorOffset: 0,
    ingots:
      level.ingotCount === 1
        ? [{ x: 220, heat: 0.35 }]
        : level.isDualLane
          ? [
              { x: 180, heat: 0.45, lane: "A" },
              { x: 420, heat: 0.5, lane: "A" },
              { x: 280, heat: 0.55, lane: "B" },
              { x: 540, heat: 0.48, lane: "B" },
            ]
          : [
              { x: 160, heat: 0.35 },
              { x: 320, heat: 0.55 },
              { x: 480, heat: 0.45 },
            ],
    // Dual-lane resistance controls (Level 2+)
    isDualLane: Boolean(level.isDualLane),
    laneAResistance: 30,
    laneBResistance: 58,
    laneASpeed: 40,
    laneBSpeed: 28,
    laneBalanced: false,
    imbalanceStress: 0, // 0..100 fair failure meter for Level 2 dual-lane imbalance
    imbalanceWarned: false,
    usesCoolant: Boolean(level.usesCoolant),
    coolant: 100, // Resource pool consumed by manual venting on Level 4+
    // Delayed shadow buffer storing { t, rheostat, temp, playerX }
    shadowDelay: level.shadowDelay ?? 1.2,
    shadowHistory: [{ t: 0, rheostat: 45, temp: level.ambientHeat, playerX: startX }],
    shadow: { rheostat: 45, temp: level.ambientHeat, playerX: startX },
    // Cycling vents
    vents: level.vents.map((v, i) => ({
      ...v,
      phase: "idle",
      timer: (i * 1.3) % (level.ventCyclePeriod || 5.0),
      cyclePeriod: level.ventCyclePeriod || 5.0,
      activeDuration: level.ventActiveDuration || 1.2,
      warningDuration: 0.9,
      manualCooldown: 0,
    })),
  };
}

export function triggerManualVent(vent, mech) {
  if (vent.manualCooldown > 0) return false;
  if (mech.usesCoolant && mech.coolant < 35) return false;
  if (mech.usesCoolant) {
    mech.coolant = Math.max(0, mech.coolant - 35);
  }
  vent.phase = "active";
  vent.timer = 0;
  vent.manualCooldown = 2.5;
  mech.temperature = Math.max(0, mech.temperature - 10);
  mech.crustThickness = Math.min(1, mech.crustThickness + 0.08);
  return true;
}

function updateCrustAndCoil(mech, level, valves, dt) {
  // Higher rheostat thins the basalt crust; lower rheostat lets it solidify
  const targetCrust = Math.max(0.08, Math.min(0.95, 1.0 - mech.rheostat * 0.0085));
  mech.crustThickness += (targetCrust - mech.crustThickness) * Math.min(1, dt * 0.7);

  // Coil resistance increases as crust thickens and drops when valves open
  const baseR = level.baseResistance || 40;
  const openCount = valves.filter((v) => v.open).length;
  const targetR = Math.max(
    10,
    Math.min(100, baseR + mech.crustThickness * 38 - openCount * 6)
  );
  mech.coilResistance += (targetR - mech.coilResistance) * Math.min(1, dt * 1.6);

  // Effective thermal target from ambient heat, rheostat, open valves, and crust insulation
  const valveBoost = valves.reduce((sum, v) => sum + (v.open ? v.power : 0), 0);
  const insulationFactor = 1.15 - mech.crustThickness * 0.55;
  const desiredTemp = Math.min(
    100,
    level.ambientHeat + (mech.rheostat * 0.48 + valveBoost * 0.42) * insulationFactor
  );
  mech.temperature += (desiredTemp - mech.temperature) * Math.min(1, dt * 1.35);
}

function updateConveyor(mech, dt) {
  if (mech.isDualLane) {
    const dragA = 1 - mech.laneAResistance * 0.006;
    const dragB = 1 - mech.laneBResistance * 0.006;
    const speedA = Math.max(14, (24 + mech.rheostat * 1.45) * dragA);
    const speedB = Math.max(14, (24 + mech.rheostat * 1.45) * dragB);

    mech.laneASpeed += (speedA - mech.laneASpeed) * Math.min(1, dt * 2.5);
    mech.laneBSpeed += (speedB - mech.laneBSpeed) * Math.min(1, dt * 2.5);
    mech.conveyorSpeed = (mech.laneASpeed + mech.laneBSpeed) / 2;
    mech.conveyorOffset = (mech.conveyorOffset + mech.conveyorSpeed * dt) % 28;
    const diff = Math.abs(mech.laneAResistance - mech.laneBResistance);
    mech.laneBalanced = diff <= 12;

    // Fair imbalance stress with a 1.5s grace window at level start
    if (mech.elapsed > 1.5) {
      if (!mech.laneBalanced) {
        const rate = 5 + (diff - 12) * 0.25;
        mech.imbalanceStress = Math.min(100, mech.imbalanceStress + rate * dt);
      } else {
        mech.imbalanceStress = Math.max(0, mech.imbalanceStress - 14 * dt);
        if (mech.imbalanceStress < 40) mech.imbalanceWarned = false;
      }
    }

    for (const ingot of mech.ingots) {
      const spd = ingot.lane === "B" ? mech.laneBSpeed : mech.laneASpeed;
      ingot.x += spd * dt;
      ingot.heat = Math.max(0.1, Math.min(1, mech.temperature / 100));
      if (ingot.x > 668) ingot.x = 132;
    }
    return;
  }

  // Conveyor speed responds directly to rheostat and inversely to coil resistance
  const resistanceDrag = 1 - mech.coilResistance * 0.0045;
  const targetSpeed = Math.max(12, (20 + mech.rheostat * 1.55) * resistanceDrag);
  mech.conveyorSpeed += (targetSpeed - mech.conveyorSpeed) * Math.min(1, dt * 2.5);
  mech.conveyorOffset = (mech.conveyorOffset + mech.conveyorSpeed * dt) % 28;

  // Move basalt ingots along the conduit deck (132 .. 668)
  for (const ingot of mech.ingots) {
    ingot.x += mech.conveyorSpeed * dt;
    ingot.heat = Math.max(0.1, Math.min(1, mech.temperature / 100));
    if (ingot.x > 668) {
      ingot.x = 132;
    }
  }
}

function updateDelayedShadow(mech, playerX) {
  mech.shadowHistory.push({
    t: mech.elapsed,
    rheostat: mech.rheostat,
    temp: mech.temperature,
    playerX,
  });

  const targetTime = mech.elapsed - mech.shadowDelay;
  while (mech.shadowHistory.length > 1 && mech.shadowHistory[1].t <= targetTime) {
    mech.shadowHistory.shift();
  }

  const sample = mech.shadowHistory[0];
  mech.shadow.rheostat = sample.rheostat;
  mech.shadow.temp = sample.temp;
  mech.shadow.playerX = sample.playerX;
}

function updateCyclingVents(mech, dt, onVentBurst) {
  for (const v of mech.vents) {
    if (v.manualCooldown > 0) {
      v.manualCooldown = Math.max(0, v.manualCooldown - dt);
    }

    v.timer += dt;

    if (v.phase === "idle") {
      if (v.timer >= v.cyclePeriod - v.warningDuration) {
        v.phase = "warning";
        v.timer = 0;
      }
    } else if (v.phase === "warning") {
      if (v.timer >= v.warningDuration) {
        v.phase = "active";
        v.timer = 0;
        if (onVentBurst) onVentBurst(v);
      }
    } else if (v.phase === "active") {
      // Active vent gently cools the core and thickens basalt crust
      mech.temperature = Math.max(0, mech.temperature - 8 * dt);
      mech.crustThickness = Math.min(1, mech.crustThickness + 0.04 * dt);
      if (v.timer >= v.activeDuration) {
        v.phase = "cooldown";
        v.timer = 0;
      }
    } else if (v.phase === "cooldown") {
      if (v.timer >= 1.2) {
        v.phase = "idle";
        v.timer = 0;
      }
    }
  }
}

export function stepMechanics(mech, level, valves, playerX, dt, { onVentBurst } = {}) {
  mech.elapsed += dt;
  if (mech.usesCoolant) {
    const regen = mech.temperature <= level.targetMax ? 12 : 7;
    mech.coolant = Math.min(100, mech.coolant + regen * dt);
  }
  updateCrustAndCoil(mech, level, valves, dt);
  updateConveyor(mech, dt);
  updateDelayedShadow(mech, playerX);
  updateCyclingVents(mech, dt, onVentBurst);
}
