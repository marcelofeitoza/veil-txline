use pinocchio::Address;
use solana_sha256_hasher::hashv;

use crate::constants::TICKET_DOMAIN;

pub fn compute_ticket_commitment(
    program_id: &Address,
    market: &Address,
    outcome: u8,
    fixed_stake: u64,
    recipient: &Address,
    funder: &Address,
    nonce: &[u8; 32],
) -> [u8; 32] {
    let outcome_bytes = [outcome];
    let stake_bytes = fixed_stake.to_le_bytes();
    hashv(&[
        &TICKET_DOMAIN,
        program_id.as_ref(),
        market.as_ref(),
        &outcome_bytes,
        &stake_bytes,
        recipient.as_ref(),
        funder.as_ref(),
        nonce,
    ])
    .to_bytes()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_identity_field_binds_the_ticket() {
        let program = Address::new_from_array([1; 32]);
        let market = Address::new_from_array([2; 32]);
        let recipient = Address::new_from_array([3; 32]);
        let funder = Address::new_from_array([4; 32]);
        let nonce = [5; 32];
        let baseline =
            compute_ticket_commitment(&program, &market, 1, 10, &recipient, &funder, &nonce);
        assert_ne!(
            baseline,
            compute_ticket_commitment(
                &program,
                &market,
                1,
                10,
                &recipient,
                &Address::new_from_array([6; 32]),
                &nonce,
            )
        );
        assert_ne!(
            baseline,
            compute_ticket_commitment(&program, &market, 0, 10, &recipient, &funder, &nonce,)
        );
    }
}
