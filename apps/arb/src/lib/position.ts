import { HOURS_PER_YEAR } from "./normalize";

export interface PositionInput {
  notionalUsd: number; // per leg
  leverage: number; // per leg
  holdHours: number;
  spreadHourly: number; // per-hour funding spread you collect
  roundTripCostFrac: number; // all fees + spread + slippage, both legs, open + close
}

export interface PositionResult {
  marginPerLegUsd: number;
  capitalUsd: number; // both legs
  fundingUsd: number;
  costUsd: number;
  netUsd: number;
  netAprOnCapital: number;
  breakevenHours: number;
  /** price move against one leg that would roughly wipe its margin (ignores maintenance margin) */
  adverseMoveToLiqFrac: number;
}

export function positionCalc(p: PositionInput): PositionResult {
  const lev = Math.max(1, p.leverage);
  const marginPerLegUsd = p.notionalUsd / lev;
  const capitalUsd = 2 * marginPerLegUsd;
  const fundingUsd = p.notionalUsd * p.spreadHourly * p.holdHours;
  const costUsd = p.notionalUsd * p.roundTripCostFrac;
  const netUsd = fundingUsd - costUsd;
  return {
    marginPerLegUsd,
    capitalUsd,
    fundingUsd,
    costUsd,
    netUsd,
    netAprOnCapital: capitalUsd > 0 && p.holdHours > 0 ? (netUsd / capitalUsd) * (HOURS_PER_YEAR / p.holdHours) : NaN,
    breakevenHours: p.spreadHourly > 0 ? p.roundTripCostFrac / p.spreadHourly : Infinity,
    adverseMoveToLiqFrac: 1 / lev,
  };
}
