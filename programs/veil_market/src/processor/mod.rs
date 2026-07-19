mod cancel;
mod claim;
mod commit;
mod finalize;
mod initialize;
mod refund;
mod resolve;
mod reveal;
mod sweep;

use pinocchio::{AccountView, Address, ProgramResult};

use crate::instruction::Opcode;

pub fn process(
    program_id: &Address,
    accounts: &mut [AccountView],
    opcode: Opcode,
    data: &[u8],
) -> ProgramResult {
    match opcode {
        Opcode::InitializeMarket => initialize::process(program_id, accounts, data),
        Opcode::CommitPosition => commit::process(program_id, accounts, data),
        Opcode::ResolveMarket => resolve::process(program_id, accounts, data),
        Opcode::RevealWinner => reveal::process(program_id, accounts, data),
        Opcode::FinalizeSettlement => finalize::process(program_id, accounts, data),
        Opcode::Claim => claim::process(program_id, accounts, data),
        Opcode::CancelMarket => cancel::process(program_id, accounts, data),
        Opcode::Refund => refund::process(program_id, accounts, data),
        Opcode::Sweep => sweep::process(program_id, accounts, data),
    }
}
