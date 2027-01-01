// Luto ng Araw — the karinderya order board, pure + deterministic.
// Each day two rotating orders demand harvest produce; fulfilling pays a
// premium over the palengke price plus a mood tip. The day seed makes the
// board identical across clients/reloads — the done-flags live in the save.
import { CROPS } from './farming';

export interface OrderRow {
  cropId: string;
  qty: number;
  bonusBps: number; // premium over the crop's palengke value, basis points
  done: boolean;
}

export interface OrderBoard {
  day: number;
  rows: OrderRow[];
}

const ORDER_BONUS_BPS = 1500; // +50% over palengke price

// Deterministic per day: two DISTINCT crops, qty 2–4.
export function ordersForDay(day: number): OrderBoard {
  const rows: OrderRow[] = [];
  let h = (day * 2654435761) >>> 0;
  const next = (): number => {
    h = (h * 1103515245 + 12345) >>> 0;
    return h / 4294967296;
  };
  while (rows.length < 2) {
    const crop = CROPS[Math.floor(next() * CROPS.length)]!;
    if (rows.some((r) => r.cropId === crop.id)) continue;
    rows.push({ cropId: crop.id, qty: 2 + Math.floor(next() * 3), bonusBps: ORDER_BONUS_BPS, done: false });
  }
  return { day, rows };
}

export function boardForDay(board: OrderBoard, today: number): OrderBoard {
  return board.day === today ? board : ordersForDay(today);
}
