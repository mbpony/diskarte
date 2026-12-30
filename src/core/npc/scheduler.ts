export interface NpcSchedule { npcId: string; role: string; startHour: number; endHour: number; poiId: string; }
export class Scheduler {
  constructor(private schedules: NpcSchedule[]) {}
  atPoi(poiId: string, hour: number): string[] {
    return this.schedules
      .filter((s) => s.poiId === poiId && hour >= s.startHour && hour < s.endHour)
      .map((s) => s.npcId);
  }
  whereIs(npcId: string, hour: number): string | null {
    const s = this.schedules.find((x) => x.npcId === npcId && hour >= x.startHour && hour < x.endHour);
    return s ? s.poiId : null;
  }
}
