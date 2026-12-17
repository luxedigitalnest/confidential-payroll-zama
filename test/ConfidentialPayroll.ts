import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { network } from 'hardhat';

void describe('ConfidentialPayroll', async () => {
  const { viem, fhevm } = await network.create();
  const [employer, employee, outsider] = await viem.getWalletClients();

  void it('issues a private voucher and records employee acknowledgment', async () => {
    const token = await viem.deployContract('TestConfidentialToken');
    const payroll = await viem.deployContract('ConfidentialPayroll', [token.address]);
    await token.write.setOperator([payroll.address]);
    const input = await fhevm.helpers.encryptUint32({
      value: 4200, contractAddress: payroll.address, userAddress: employer.account.address,
    });
    await payroll.write.issue([employee.account.address, input.externalEuint32, input.inputProof]);
    const handle = await payroll.read.getAmount([0n], { account: employee.account });
    const amount = await fhevm.helpers.decryptUint32({
      euint32: handle, contractAddress: payroll.address, userAddress: employee.account.address,
    });
    assert.equal(amount, 4200);
    await assert.rejects(payroll.read.getAmount([0n], { account: outsider.account }));
    await assert.rejects(payroll.write.claim([0n], { account: outsider.account }));
    await payroll.write.claim([0n], { account: employee.account });
    assert.equal((await payroll.read.getStatus([0n]))[1], true);
    assert.equal(await token.read.calls(), 1n);
    const transferred = await payroll.read.getTransferred([0n], { account: employee.account });
    assert.equal(await fhevm.helpers.decryptUint64({ euint64: transferred, contractAddress: payroll.address, userAddress: employee.account.address }), 4200n);
    await assert.rejects(payroll.write.claim([0n], { account: employee.account }));
  });

  void it('rejects unauthorized issuance and unknown vouchers', async () => {
    const token = await viem.deployContract('TestConfidentialToken');
    const payroll = await viem.deployContract('ConfidentialPayroll', [token.address]);
    await token.write.setOperator([payroll.address]);
    await assert.rejects(payroll.read.getStatus([0n]));
    const input = await fhevm.helpers.encryptUint32({
      value: 10, contractAddress: payroll.address, userAddress: outsider.account.address,
    });
    await assert.rejects(payroll.write.issue(
      [employee.account.address, input.externalEuint32, input.inputProof], { account: outsider.account },
    ));
  });

  void it('distinguishes a zero transfer from a paid voucher', async () => {
    const token = await viem.deployContract('TestConfidentialToken');
    const payroll = await viem.deployContract('ConfidentialPayroll', [token.address]);
    await token.write.setOperator([payroll.address]);
    await token.write.setReturnZero([true]);
    const input = await fhevm.helpers.encryptUint32({
      value: 100, contractAddress: payroll.address, userAddress: employer.account.address,
    });
    await payroll.write.issue([employee.account.address, input.externalEuint32, input.inputProof]);
    await assert.rejects(payroll.read.getTransferred([0n], { account: employee.account }));
    await payroll.write.claim([0n], { account: employee.account });
    assert.equal((await payroll.read.getStatus([0n]))[1], true);
    const handle = await payroll.read.getTransferred([0n], { account: employee.account });
    const paid = await fhevm.helpers.decryptUint64({
      euint64: handle, contractAddress: payroll.address, userAddress: employee.account.address,
    });
    assert.equal(paid, 0n);
    await assert.rejects(payroll.write.claim([0n], { account: employee.account }));
    await assert.rejects(payroll.read.getTransferred([0n], { account: outsider.account }));
  });
});
