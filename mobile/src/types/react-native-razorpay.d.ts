declare module 'react-native-razorpay' {
  export type RazorpaySuccessResponse = {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  };
  export type RazorpayCheckoutOptions = {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    theme?: { color?: string };
    prefill?: { email?: string; contact?: string; name?: string };
  };
  const RazorpayCheckout: { open(options: RazorpayCheckoutOptions): Promise<RazorpaySuccessResponse> };
  export default RazorpayCheckout;
}
