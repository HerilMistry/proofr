export type VerificationConfidence = "public" | "verified" | "catch-all" | "pattern-guess";

export type VerificationResult = {
  confidence: VerificationConfidence;
  method: string;
  checkedAt: Date;
};

export interface PaidEmailVerifier {
  verify(address: string): Promise<VerificationResult>;
}

export const paidVerifierStub: PaidEmailVerifier = {
  async verify(): Promise<VerificationResult> {
    throw new Error("No paid email verifier is configured.");
  }
};
