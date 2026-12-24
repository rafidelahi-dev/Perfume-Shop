import { describe, expect, it } from 'vitest'
import { findDrop, lowsBySize } from '@/lib/priceDrop'

describe('price drops', () => {
  it('keeps the cheapest price in stock for each size', () => {
    expect(lowsBySize([
      { size_ml: 10, price: 500, in_stock: true },
      { size_ml: 10, price: 450, in_stock: true },
      { size_ml: 10, price: 300, in_stock: false },
      { size_ml: null, price: 100, in_stock: true },
      { size_ml: 100, price: 4500, in_stock: true },
    ])).toEqual({ 10: 450, 100: 4500 })
  })
  it('compares like with like and reports the biggest drop', () => {
    expect(findDrop({ 10: 450, 100: 4500 }, { 10: 420, 100: 3900 })).toEqual({ size_ml: 100, was: 4500, now: 3900 })
  })
  it('ignores small changes, rises, new sizes and unbelievable prices', () => {
    expect(findDrop({ 100: 4500 }, { 100: 4400 })).toBeNull()
    expect(findDrop({ 100: 4500 }, { 100: 5000 })).toBeNull()
    expect(findDrop({ 100: 4500 }, { 5: 300 })).toBeNull()
    expect(findDrop({ 100: 4500 }, { 100: 450 })).toBeNull()
  })
})
