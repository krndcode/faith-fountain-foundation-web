declare module "@paystack/inline-js" {
  export interface PaystackSuccessResponse {
    id?: number;
    reference: string;
    message?: string;
  }

  export interface PaystackErrorResponse {
    message: string;
  }

  export interface PaystackLoadResponse {
    id: number;
    accessCode: string;
    customer: unknown;
  }

  export interface PaystackCallbacks {
    onSuccess?: (transaction: PaystackSuccessResponse) => void;
    onCancel?: () => void;
    onError?: (error: PaystackErrorResponse) => void;
    onLoad?: (response: PaystackLoadResponse) => void;
  }

  export default class PaystackPop {
    constructor();
    resumeTransaction(
      accessCode: string,
      callbacks?: PaystackCallbacks
    ): unknown;
    cancelTransaction(id: number | string | unknown): void;
  }
}
