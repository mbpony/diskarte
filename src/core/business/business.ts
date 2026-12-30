// Post-MVP stub (GDD §13.6). Interface only in v0.1.
export interface BusinessService { list(): string[]; }
export const businessStub: BusinessService = { list: () => [] };
