use pinocchio::Address;

pub const ABI_VERSION: u8 = 1;
pub const LAYOUT_VERSION: u8 = 1;
pub const ACCOUNT_MAGIC: [u8; 4] = *b"VEIL";

pub const MARKET_SEED: &[u8] = b"market";
pub const VAULT_SEED: &[u8] = b"vault";
pub const POSITION_SEED: &[u8] = b"position";
pub const TXLINE_ROOT_SEED: &[u8] = b"daily_scores_roots";

pub const TICKET_DOMAIN: [u8; 16] = *b"VEIL_TICKET_V1\0\0";
pub const UNSET_OUTCOME: u8 = u8::MAX;

pub const MARKET_LEN: usize = 272;
pub const POSITION_LEN: usize = 152;
pub const VAULT_LEN: usize = 8;

// Two-stat V2 payload with at most 23 total proof nodes. Together with the
// 1.4M compute-budget instruction this keeps the legacy transaction <= 1232 bytes.
pub const MAX_TXLINE_INPUT_LEN: usize = 903;
pub const MAX_PROOF_NODES: u32 = 24;
pub const MILLIS_PER_DAY: i64 = 86_400_000;
pub const FINAL_SCORE_PERIOD: i32 = 100;
pub const SCORE_0_KEY: u32 = 1;
pub const SCORE_1_KEY: u32 = 2;
pub const MIN_LIVE_REVEAL_DURATION_SECONDS: i64 = 300;
pub const MIN_LIVE_SETTLEMENT_DURATION_SECONDS: i64 = 3_600;
pub const MIN_REPLAY_REVEAL_DURATION_SECONDS: i64 = 15;
pub const MIN_REPLAY_SETTLEMENT_DURATION_SECONDS: i64 = 60;

pub const TXLINE_DEVNET_ID: Address = Address::new_from_array([
    86, 117, 159, 44, 144, 95, 120, 96, 200, 99, 119, 20, 191, 36, 145, 48, 157, 192, 113, 129, 81,
    63, 122, 36, 191, 62, 218, 248, 127, 119, 80, 3,
]);

pub const VALIDATE_STAT_V2_DISCRIMINATOR: [u8; 8] = [208, 215, 194, 214, 241, 71, 246, 178];
