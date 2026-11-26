export interface MstsOrder {
  code: string;
  orderedAt: string;
  atfStatus: string | null;
  atfCreated: boolean;
}

export interface MstsLocation {
  address: string | null;
  district: string | null;
  city: string | null;
  branch: string | null;
  /** YYYY-MM-DD */
  expectedDate: string | null;
  /** "08:30 - 17:00" */
  expectedWindow: string | null;
}

export interface MstsParty {
  name: string | null;
  phone: string | null;
  address: string | null;
  district: string | null;
  city: string | null;
  branch: string | null;
}

export interface MstsOrderDetail {
  code: string;
  orderStatus: string | null;
  generalStatus: string | null;
  currentStatus: string | null;
  currentBranch: string | null;
  fullName: string | null;
  phone: string | null;
  pickup: MstsLocation;
  delivery: MstsLocation;
  atfCreated: boolean;
  atfNumbers: string[];
  packages: { line: number; product: string | null }[];
  sender: MstsParty | null;
  receiver: MstsParty | null;
}
