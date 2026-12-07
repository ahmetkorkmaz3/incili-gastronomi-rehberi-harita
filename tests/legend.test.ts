import { describe, it, expect, afterEach } from 'vitest';
import { mountLegendButton, renderLegend } from '../src/legend';
import { closeModal } from '../src/modal';

const counts = { p5: 22, p4: 108, p3: 187, p2: 169, p1: 67 };

afterEach(() => closeModal());

describe('renderLegend', () => {
  it('explains all five ratings with their counts', () => {
    const text = renderLegend(counts).textContent!;
    for (const label of ['5 İnci', '4 İnci', '3 İnci', '2 İnci', '1 İnci']) expect(text).toContain(label);
    expect(text).toContain('Sıra dışı bir deneyim.');
    expect(text).toContain('187 restoran');
  });
});

describe('mountLegendButton', () => {
  it('opens the guide on click', () => {
    const host = document.createElement('div');
    document.body.append(host);
    mountLegendButton(host, counts);
    host.querySelector('button')!.click();
    expect(document.querySelector('.modal__card--legend')).not.toBeNull();
  });
});
