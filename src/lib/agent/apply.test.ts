import { describe, expect, it, vi } from 'vitest';
import { applyProposal, type ApplyDeps } from './apply';
import { NOW } from './fixtures';
import type { AgentOrder } from './types';

const lateOrder: AgentOrder = {
  id: 'CG111111', placedAt: NOW - 2 * 3600_000, etaMinutes: 30, windowMinutes: 30, total: 400, discount: 0, deliveryFee: 25,
  restaurantName: 'Test', items: [], arrivedAt: null, credited: 0, creditFiled: false,
};

function deps(over: Partial<ApplyDeps> = {}): ApplyDeps {
  return {
    now: NOW,
    addDish: vi.fn(() => true),
    applyCoupon: vi.fn(),
    createGroup: vi.fn(async () => {}),
    addToGroup: vi.fn(async () => {}),
    findOrder: vi.fn(() => lateOrder),
    fileCredit: vi.fn(),
    addHelpCase: vi.fn(),
    addBooking: vi.fn(),
    cafeName: () => 'Test Café',
    bookingFee: 0,
    navigate: vi.fn(),
    ...over,
  };
}

describe('applyProposal', () => {
  it('adds each dish line to the cart', async () => {
    const d = deps();
    const r = await applyProposal({ kind: 'add_to_cart', restaurantId: 'r1', items: [{ dishId: 'd1', qty: 2 }], summary: '' }, d);
    expect(r.ok).toBe(true);
    expect(d.addDish).toHaveBeenCalledWith('r1', 'd1', 2);
  });
  it('reports a conflict when the cart holds another restaurant', async () => {
    const r = await applyProposal({ kind: 'add_to_cart', restaurantId: 'r1', items: [{ dishId: 'd1', qty: 1 }], summary: '' }, deps({ addDish: () => false }));
    expect(r.ok).toBe(false);
  });
  it('applies a coupon', async () => {
    const d = deps();
    await applyProposal({ kind: 'apply_coupon', code: 'CAMPUS10', summary: '' }, d);
    expect(d.applyCoupon).toHaveBeenCalledWith('CAMPUS10');
  });
  it('adds the late credit to the wallet for a missed window, once', async () => {
    const d = deps();
    const r = await applyProposal({ kind: 'file_claim', orderId: 'CG111111', issue: 'late', summary: '' }, d);
    expect(r.ok).toBe(true);
    expect(d.fileCredit).toHaveBeenCalledWith('CG111111', 50);
  });
  it('records a case, not a credit, for a wrong item', async () => {
    const d = deps();
    await applyProposal({ kind: 'file_claim', orderId: 'CG111111', issue: 'wrong', summary: '' }, d);
    expect(d.fileCredit).not.toHaveBeenCalled();
    expect(d.addHelpCase).toHaveBeenCalledWith(expect.objectContaining({ issue: 'wrong', orderId: 'CG111111' }));
  });
  it('says so when the claim order is no longer on the device', async () => {
    const r = await applyProposal({ kind: 'file_claim', orderId: 'CG999999', issue: 'late', summary: '' }, deps({ findOrder: () => undefined }));
    expect(r.ok).toBe(false);
  });
  it('books a table with the waived fee', async () => {
    const d = deps();
    await applyProposal({ kind: 'book_table', cafeId: 'c1', dateKey: '2026-12-11', time: '19:00', guests: 2, deal: null, summary: '' }, d);
    expect(d.addBooking).toHaveBeenCalledWith(expect.objectContaining({ cafeId: 'c1', cafeName: 'Test Café', fee: 0, time: '19:00' }));
  });
  it('opens checkout and other pages only after confirmation', async () => {
    const d = deps();
    await applyProposal({ kind: 'open_checkout', summary: '' }, d);
    await applyProposal({ kind: 'open_page', href: '/validate', summary: '' }, d);
    expect(d.navigate).toHaveBeenNthCalledWith(1, '/checkout');
    expect(d.navigate).toHaveBeenNthCalledWith(2, '/validate');
  });
  it('answers in Hindi when asked', async () => {
    const r = await applyProposal({ kind: 'open_checkout', summary: '' }, deps(), 'hi');
    expect(r.message).toMatch(/[ऀ-ॿ]/);
  });
});
