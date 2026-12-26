import { describe, expect, it } from 'vitest'
import { product } from '@/test/fixtures'
import { emptyProduct, guideSections, productFromForm, productToForm } from './productForm'

describe('product form', () => {
  it('builds the request from the form text', () => {
    expect(
      productFromForm({
        ...emptyProduct,
        sku: ' aur-spk-002 ',
        categoryId: '1',
        name: ' Aurora Mini ',
        description: 'Small speaker',
        price: '29.5',
        currency: 'eur',
        tags: 'audio, , bluetooth ',
        imageUrls: 'https://img.test/a.webp\n\n https://img.test/b.webp ',
        attributes: 'weight: 0.3 kg\nwaterproof: true\nwarranty years: 2\nno colon line\nnote: "quoted"',
        userGuide: '# Aurora Mini\n\n## Overview\n\nText\n\n## Pairing ##\n\nMore',
      }),
    ).toEqual({
      sku: 'AUR-SPK-002',
      categoryId: 1,
      name: 'Aurora Mini',
      brand: undefined,
      description: 'Small speaker',
      price: 29.5,
      currency: 'EUR',
      rating: undefined,
      tags: ['audio', 'bluetooth'],
      imageUrls: ['https://img.test/a.webp', 'https://img.test/b.webp'],
      dimensions: undefined,
      attributes: { weight: '0.3 kg', waterproof: true, 'warranty years': 2, note: '"quoted"' },
      userGuide: '# Aurora Mini\n\n## Overview\n\nText\n\n## Pairing ##\n\nMore',
      guideSections: ['Overview', 'Pairing'],
    })
  })

  it('sends the dimensions once one is filled in', () => {
    expect(productFromForm({ ...emptyProduct, width: '10', height: '', depth: '2' }).dimensions).toEqual({
      width: 10,
      height: 0,
      depth: 2,
    })
  })

  it('takes the sections from # headings when the guide has no ## headings', () => {
    expect(guideSections('# Overview\ntext\n# Pairing\n### Detail')).toEqual(['Overview', 'Pairing'])
    expect(guideSections('No headings')).toEqual([])
  })

  it('leaves the fields of a product saved without brand, rating and dimensions empty', () => {
    const bare = { ...product, brand: null, rating: null, dimensions: null } as unknown as typeof product
    const values = productToForm(bare, '')
    expect(values).toMatchObject({ brand: '', rating: '', width: '', height: '', depth: '' })
    expect(productFromForm(values)).toMatchObject({ brand: undefined, rating: undefined, dimensions: undefined })
  })

  it('fills the form from a product and reads it back unchanged', () => {
    const values = productToForm({ ...product, attributes: { weight: '0.6 kg', discount: 5 } }, '## Overview\nText')
    expect(values).toMatchObject({
      sku: 'AUR-SPK-001',
      categoryId: '1',
      price: '59',
      tags: 'audio, bluetooth',
      imageUrls: 'https://img.test/aurora-1.webp\nhttps://img.test/aurora-2.webp',
      width: '18.5',
      attributes: 'weight: 0.6 kg\ndiscount: 5',
    })
    expect(productFromForm(values)).toMatchObject({
      sku: product.sku,
      price: product.price,
      rating: product.rating,
      tags: product.tags,
      imageUrls: product.imageUrls,
      dimensions: product.dimensions,
      attributes: { weight: '0.6 kg', discount: 5 },
      guideSections: ['Overview'],
    })
  })
})
