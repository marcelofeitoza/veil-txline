use pinocchio::error::ProgramError;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum VeilError {
    WrongPhase = 0x1000,
    CommitClosed = 0x1001,
    ResolutionWindow = 0x1002,
    RevealClosed = 0x1003,
    SettlementNotReady = 0x1004,
    SettlementClosed = 0x1005,
    CommitmentMismatch = 0x1006,
    WrongOutcome = 0x1007,
    AlreadySettled = 0x1008,
    InvalidPda = 0x1009,
    InvalidAccount = 0x100a,
    InvalidMarketConfig = 0x100b,
    InvalidMode = 0x100c,
    InvalidTxLineProgram = 0x100d,
    InvalidRoot = 0x100e,
    InvalidProof = 0x100f,
    MissingReturnData = 0x1010,
    WrongReturnProgram = 0x1011,
    MalformedReturnData = 0x1012,
    TxLineRejected = 0x1013,
    VaultInsolvent = 0x1014,
    ArithmeticOverflow = 0x1015,
    InvalidRecipient = 0x1016,
    InvalidFunder = 0x1017,
    SweepNotReady = 0x1018,
    AccountAlias = 0x1019,
    InvalidSystemProgram = 0x101a,
    PayoutUnavailable = 0x101b,
}

impl From<VeilError> for ProgramError {
    fn from(value: VeilError) -> Self {
        Self::Custom(value as u32)
    }
}

pub type VeilResult<T = ()> = Result<T, ProgramError>;

#[inline(always)]
pub fn arithmetic_error() -> ProgramError {
    VeilError::ArithmeticOverflow.into()
}
