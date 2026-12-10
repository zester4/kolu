export type BlueprintData = {
  companyName: string;
  industry: string;
  website: string;
  description: string;
  products: string[];
  customerSegments: string[];
  operatingPrinciples: string[];
  goals: { name: string; metric: string; target: string }[];
  approvalRules: {
    action: string;
    requiresApproval: boolean;
    limit?: string;
  }[];
};

export const EMPTY_BLUEPRINT: BlueprintData = {
  approvalRules: [],
  companyName: "",
  customerSegments: [],
  description: "",
  goals: [],
  industry: "",
  operatingPrinciples: [],
  products: [],
  website: "",
};
