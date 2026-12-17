import './style.css';
import artifact from './contract.json';
import { createPublicClient, createWalletClient, custom, http, isAddress, parseAbi } from 'viem';
import { bscTestnet as chain } from 'viem/chains';
import { ZamaSDK } from '@zama-fhe/sdk';
import { createConfig } from '@zama-fhe/sdk/viem';
import { bscTestnet as fheChain } from '@zama-fhe/sdk/chains';
import { web } from '@zama-fhe/sdk/web';

const abi = parseAbi([
  'function employer() view returns (address)',
  'function nextId() view returns (uint256)',
  'function token() view returns (address)',
  'function getTransferred(uint256 id) view returns (bytes32)',
  'function issue(address employee, bytes32 encryptedAmount, bytes proof) returns (uint256)',
  'function getAmount(uint256 id) view returns (bytes32)',
  'function getStatus(uint256 id) view returns (address employee, bool acknowledged)',
  'function claim(uint256 id)'
]);
const testToken = '0xbD875FBC6048461f703691793049Da082CeF9e78';
const mockUnderlying = '0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc';
const mockAbi = parseAbi(['function mint(address to, uint256 amount)']);
const tokenAbi = parseAbi([
  'function setOperator(address operator, uint48 until)',
  'function isOperator(address holder, address spender) view returns (bool)'
]);
const el = id => document.getElementById(id);
const message = text => { el('message').textContent = text; };
const publicClient = createPublicClient({ chain, transport: http() });
let account, wallet, sdk;
function address(id) {
  const value = el(id).value.trim();
  if (!isAddress(value)) throw new Error('Enter a valid ' + id + ' address.');
  return value;
}
function voucherId() {
  const value = el('id').value;
  if (!/^\d+$/.test(value)) throw new Error('Enter a nonnegative voucher ID.');
  return BigInt(value);
}
async function ready() {
  if (!account || !wallet || !sdk) throw new Error('Connect a BNB testnet wallet first.');
  if (Number(await window.ethereum.request({ method: 'eth_chainId' })) !== 97) throw new Error('Switch to BNB testnet.');
  const accounts = await window.ethereum.request({ method: 'eth_accounts' });
  if (!accounts.some(a => a.toLowerCase() === account.toLowerCase())) throw new Error('Reconnect the selected wallet.');
  const contract = address('contract');
  const token = await publicClient.readContract({ address: contract, abi, functionName: 'token' });
  if (token.toLowerCase() !== testToken.toLowerCase()) throw new Error('Only the configured BNB testnet mock token is supported.');
  return contract;
}
function bind(id, action) {
  el(id).addEventListener('click', async () => {
    el(id).disabled = true;
    try { await action(); } catch (error) { message(error.shortMessage || error.message || 'Action failed.'); }
    finally { el(id).disabled = false; }
  });
}
bind('mint', async () => {
  if (!account || !wallet || Number(await window.ethereum.request({ method: 'eth_chainId' })) !== 97) throw new Error('Connect BNB testnet first.');
  await publicClient.simulateContract({ address: mockUnderlying, abi: mockAbi, functionName: 'mint', args: [account, 1000000n], account });
  const hash = await wallet.writeContract({ address: mockUnderlying, abi: mockAbi, functionName: 'mint', args: [account, 1000000n], account, chain });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error('Mint reverted: ' + hash);
  message('Mock mint confirmed: ' + hash);
});
bind('shield', async () => {
  if (!sdk || Number(await window.ethereum.request({ method: 'eth_chainId' })) !== 97) throw new Error('Connect BNB testnet first.');
  const result = await sdk.createWrappedToken(testToken).shield(1000000n, { approvalStrategy: 'exact' });
  message('Shield completed: ' + String(result.transactionHash || result.hash || 'check wallet receipt'));
});
bind('deploy', async () => {
  if (!account || !wallet) throw new Error('Connect a BNB testnet wallet first.');
  if (Number(await window.ethereum.request({ method: 'eth_chainId' })) !== 97) throw new Error('Deployment is restricted to BNB testnet.');
  const code = await publicClient.getCode({ address: testToken });
  if (!code || code === '0x') throw new Error('Official test token code is unavailable.');
  const hash = await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args: [testToken], account, chain });
  message('Deployment submitted: ' + hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success' || !receipt.contractAddress) throw new Error('Deployment reverted: ' + hash);
  el('contract').value = receipt.contractAddress;
  message('BNB testnet deployment confirmed: ' + receipt.contractAddress + ' / ' + hash);
});
bind('connect', async () => {
  if (!window.ethereum) throw new Error('An injected wallet is required.');
  const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
  if (!accounts.length) throw new Error('No wallet account selected.');
  const chainId = await window.ethereum.request({ method: 'eth_chainId' });
  if (Number(chainId) !== 97) {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x61' }] });
  }
  account = accounts[0];
  wallet = createWalletClient({ account, chain, transport: custom(window.ethereum) });
  sdk = new ZamaSDK(createConfig({
    chains: [fheChain], publicClient, walletClient: wallet,
    ethereum: window.ethereum, relayers: { [fheChain.id]: web() }
  }));
  el('account').textContent = 'Connected: ' + account;
  message('Connected to BNB testnet.');
});
async function send(contract, functionName, args) {
  const hash = await wallet.writeContract({ address: contract, abi, functionName, args, account, chain });
  message('Submitted ' + hash + '. Waiting for receipt.');
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error('Transaction reverted: ' + hash);
  message('Confirmed: ' + hash);
}
async function operator(until) {
  const contract = await ready();
  const employer = await publicClient.readContract({ address: contract, abi, functionName: 'employer' });
  if (employer.toLowerCase() !== account.toLowerCase()) throw new Error('Only the employer can authorize the payroll.');
  const token = await publicClient.readContract({ address: contract, abi, functionName: 'token' });
  const hash = await wallet.writeContract({ address: token, abi: tokenAbi, functionName: 'setOperator', args: [contract, until], account, chain });
  message('Authorization submitted: ' + hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error('Authorization reverted: ' + hash);
  message('Authorization confirmed: ' + hash);
}
bind('authorize', async () => operator(BigInt(Math.floor(Date.now() / 1000) + 3600)));
bind('revoke', async () => operator(0n));
bind('issue', async () => {
  const contract = await ready(), employee = address('employee'), raw = el('amount').value;
  if (!/^\d+$/.test(raw) || BigInt(raw) > 4294967295n) throw new Error('Enter an integer from 0 to 4294967295.');
  const employer = await publicClient.readContract({ address: contract, abi, functionName: 'employer' });
  if (employer.toLowerCase() !== account.toLowerCase()) throw new Error('Only the employer can issue vouchers.');
  message('Encrypting locally…');
  const result = await sdk.encrypt({ values: [{ type: 'euint32', value: BigInt(raw) }], contractAddress: contract, userAddress: account });
  await send(contract, 'issue', [employee, result.encryptedValues[0], result.inputProof]);
  el('amount').value = '';
});
bind('inspect', async () => {
  const contract = address('contract');
  const [employee, acknowledged] = await publicClient.readContract({ address: contract, abi, functionName: 'getStatus', args: [voucherId()] });
  el('details').textContent = 'Employee: ' + employee + ' · ' + (acknowledged ? 'Payment requested' : 'Not requested');
  message('Status loaded.');
});
bind('decrypt', async () => {
  const contract = await ready();
  const handle = await publicClient.readContract({ address: contract, abi, functionName: 'getAmount', args: [voucherId()], account });
  const result = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: contract }]);
  el('details').textContent = 'Private amount: ' + String(result[handle]) + ' base units';
  message('Amount decrypted for this session.');
});
bind('ack', async () => { const contract = await ready(); await send(contract, 'claim', [voucherId()]); });
bind('paid', async () => {
  const contract = await ready();
  const handle = await publicClient.readContract({ address: contract, abi, functionName: 'getTransferred', args: [voucherId()], account });
  const result = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress: contract }]);
  el('details').textContent = 'Transferred: ' + String(result[handle]) + ' base units';
  message('Transfer amount decrypted for this session.');
});
if (window.ethereum?.on) {
  const reset = () => {
    sdk?.destroy?.();
    account = wallet = sdk = undefined;
    el('account').textContent = 'Wallet disconnected';
    el('details').textContent = '';
    message('Wallet changed. Reconnect to continue.');
  };
  window.ethereum.on('accountsChanged', reset);
  window.ethereum.on('chainChanged', reset);
}
function resetWallet() {
  account = wallet = sdk = undefined;
  el('account').textContent = 'Wallet disconnected';
  el('details').textContent = '';
  message('Wallet changed. Connect again to continue.');
}
if (window.ethereum?.on) {
  window.ethereum.on('accountsChanged', resetWallet);
  window.ethereum.on('chainChanged', resetWallet);
}
