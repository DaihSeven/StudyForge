import { Injectable } from '@nestjs/common';
import type { RandomSource } from '@studyforge/quiz/domain';
import { randomInt } from 'node:crypto';

/** Aleatoriedade do sorteio: `crypto.randomInt`, em [0, 1). Os testes do domínio usam uma fonte determinística no lugar. */
@Injectable()
export class CryptoRandomSource implements RandomSource {
  next(): number {
    return randomInt(0, 2 ** 32) / 2 ** 32;
  }
}
