import { createPublicClient, http, parseAbi } from 'viem';
import { bscTestnet } from 'viem/chains';
import { writeFile } from 'node:fs/promises';
const client = createPublicClient({ chain: bscTestnet, transport: http() });
const contract = '0xd4c7e56288f0230e8beff48f8e05226ec367220c';
const token = '0xbD875FBC6048461f703691793049Da082CeF9e78';
const employer = '0xADFC0cb6819BC49939b021E45b0d43306575e5d3';
const hashes = {
  deployment: '0x273c185bb59bac5b03b759d2de856b6592104b6c182573881ec89b4e421195be',
  mintMock: '0xe68fecb8640be7b1e27b1eb20d90b388815c3ac468520a7c8d89a4d1d39a374d',
  authorization: '0xe3e30b1fba24d2e88a941561729cac5fd099a8808973a69d015c71e69ab63f98',
  issue: '0xb5b8e36b6bd12cb844a38e84b1f94c4ec13244741ba3ceea5257c32896ffaa1a',
  claim: '0x05e48a57af9132073a55098622f1a76e89b36f7a1b39f69e2e3531b6f77244df',
  revoke: '0xe4bb2be4be7f93cabe6a9f610b7a34647398448528128a320e4d898cd5b7a355'
};
if (await client.getChainId() !== 97) throw new Error('Wrong chain');
const receipts = {};
for (const [step, hash] of Object.entries(hashes)) {
  const receipt = await client.getTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error(step + ' failed');
  receipts[step] = { hash, status: receipt.status, block: String(receipt.blockNumber) };
}
const abi = parseAbi(['function getStatus(uint256) view returns(address,bool)']);
const status = await client.readContract({ address: contract, abi, functionName: 'getStatus', args: [1n] });
const operator = await client.readContract({ address: token, abi: parseAbi(['function isOperator(address,address) view returns(bool)']), functionName: 'isOperator', args: [employer, contract] });
const report = { checkedUtc: new Date().toISOString(), chainId: 97, contract, token, receipts, voucherId: 1, employee: status[0], paymentRequested: status[1], operatorActive: operator, decryptionEvidence: 'See transferred-amount.png for separately observed UI evidence; RPC verification does not decrypt amounts.' };
await writeFile(new URL('../evidence/rpc-verification.json', import.meta.url), JSON.stringify(report,null,2));
console.log(JSON.stringify({ receipts: Object.keys(receipts), paymentRequested: status[1], operatorActive: operator }));