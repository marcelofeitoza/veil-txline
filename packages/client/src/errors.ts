export const VEIL_ERROR_MESSAGES = new Map<number, string>([
  [0x1000, "The market is in the wrong phase."],
  [0x1001, "The commit window is closed."],
  [0x1002, "The market is outside its resolution window."],
  [0x1003, "The reveal window is closed."],
  [0x1004, "Settlement is not ready."],
  [0x1005, "The claim or refund window is closed."],
  [0x1006, "The ticket does not match its commitment."],
  [0x1007, "Only the winning outcome can be revealed."],
  [0x1008, "This position or market was already settled."],
  [0x1009, "A non-canonical Veil PDA was supplied."],
  [0x100a, "An unexpected account was supplied."],
  [0x100b, "The market configuration is invalid."],
  [0x100c, "The market mode is invalid."],
  [0x100d, "The TxLINE program account is invalid."],
  [0x100e, "The TxLINE daily-root account is invalid."],
  [0x100f, "The TxLINE proof payload is invalid."],
  [0x1010, "TxLINE returned no validation result."],
  [0x1011, "Return data came from the wrong program."],
  [0x1012, "TxLINE return data was malformed."],
  [0x1013, "TxLINE rejected the score proof."],
  [0x1014, "The Veil vault accounting invariant failed."],
  [0x1015, "Arithmetic overflow was prevented."],
  [0x1016, "The payout recipient is invalid."],
  [0x1017, "The refund funder is invalid."],
  [0x1018, "The remaining pot cannot be swept yet."],
  [0x1019, "Two instruction accounts unexpectedly alias."],
  [0x101a, "The System Program account is invalid."],
  [0x101b, "No payout is available."],
]);

export function veilErrorMessage(code: number): string {
  return (
    VEIL_ERROR_MESSAGES.get(code) ?? `Unknown Veil error 0x${code.toString(16)}`
  );
}
