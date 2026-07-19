use crate::error::{arithmetic_error, VeilError, VeilResult};

pub fn checked_payout(total_locked: u64, winners: u64) -> VeilResult<(u64, u64)> {
    if winners == 0 {
        return Err(VeilError::PayoutUnavailable.into());
    }
    let payout = total_locked / winners;
    let distributed = payout.checked_mul(winners).ok_or_else(arithmetic_error)?;
    let dust = total_locked
        .checked_sub(distributed)
        .ok_or_else(arithmetic_error)?;
    Ok((payout, dust))
}

pub fn tracked_remaining(
    total_locked: u64,
    total_paid: u64,
    total_refunded: u64,
    swept: u64,
) -> VeilResult<u64> {
    total_locked
        .checked_sub(total_paid)
        .and_then(|value| value.checked_sub(total_refunded))
        .and_then(|value| value.checked_sub(swept))
        .ok_or_else(arithmetic_error)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn payout_bounds_dust() {
        let (payout, dust) = checked_payout(10, 3).unwrap();
        assert_eq!(payout, 3);
        assert_eq!(dust, 1);
        assert!(dust < 3);
    }

    #[test]
    fn remaining_rejects_overdraw() {
        assert!(tracked_remaining(1, 2, 0, 0).is_err());
    }
}
