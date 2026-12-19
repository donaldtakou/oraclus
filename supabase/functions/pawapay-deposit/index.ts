// Compatibility route retained for deployed clients; future deposits use SasPay.
import { handleSasPayDeposit } from '../_shared/saspay-deposit-handler.ts'

Deno.serve(handleSasPayDeposit)
