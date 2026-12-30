import { test, expect } from 'vitest'
import { makePinLock, recoveryCode, unwrapCode, validatePin, delayAfter } from '../src/pin'
test('PINs must be four ASCII digits, including leading zeros', () => {
  expect(() => validatePin('0009', '0009')).not.toThrow()
  for (const code of ['', '2', '555', '12345', '123a', '123\n', ' 123', '0000 '])
    expect(() => validatePin(code)).toThrow()
  expect(() => validatePin('0041', '0042')).toThrow()
  expect([1, 4, 5, 6, 7, 10, 100].map(delayAfter)).toEqual([0, 0, 30, 60, 120, 900, 900])
})
test('local binding requires both the PIN and the original non-exportable key', async () => {
  const code = recoveryCode()
  const binding = await makePinLock('0073', code)
  const other = await makePinLock('0073', code)
  expect(binding.device.extractable).toBe(false)
  expect(JSON.stringify(binding)).not.toContain(code)
  expect(await unwrapCode('0073', binding)).toBe(code)
  await expect(unwrapCode('0370', binding)).rejects.toThrow()
  await expect(unwrapCode('0073', { ...binding, device: other.device })).rejects.toThrow()
}, 30000)
