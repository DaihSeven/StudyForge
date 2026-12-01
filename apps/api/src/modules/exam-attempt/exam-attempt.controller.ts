import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Put } from '@nestjs/common';
import {
  ConfirmAnswerUseCase,
  FinishExamAttemptUseCase,
  GetExamAttemptResultUseCase,
  GetExamAttemptUseCase,
  SelectAnswerUseCase,
  shortagesOf,
  StartGeneralExamUseCase,
} from '@studyforge/quiz/application';
import {
  ConfirmAnswerRequestSchema,
  SelectAnswerRequestSchema,
  StartGeneralExamRequestSchema,
  type ConfirmAnswerRequest,
  type SelectAnswerRequest,
  type StartGeneralExamRequest,
} from '@studyforge/shared/contracts';
import type { Result } from '@studyforge/shared/domain';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

/**
 * Erros que dizem "o estado da tentativa (ou do banco) não permite isso agora" viram 409; id de tentativa ou certificação inexistente vira 404;
 * o resto é 400.
 */
const CONFLICT_CODES = new Set([
  'INSUFFICIENT_DOMAIN_QUESTIONS',
  'ATTEMPT_FINISHED',
  'ATTEMPT_NOT_FINISHED',
  'DEADLINE_PASSED',
  'QUESTION_LOCKED',
  'NOT_CURRENT_QUESTION',
  'WRONG_ANSWER_COUNT',
  'NOT_STUDY_MODE',
  'STUDY_INCOMPLETE',
  'FEEDBACK_NOT_AVAILABLE',
]);

function statusFor(code: string): HttpStatus {
  if (code === 'ATTEMPT_NOT_FOUND' || code === 'CERTIFICATION_NOT_FOUND') {
    return HttpStatus.NOT_FOUND;
  }
  return CONFLICT_CODES.has(code) ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST;
}

/** Erro de domínio -> HTTP com o `code` estável. Sem regra de negócio: só traduz. */
function unwrap<T>(result: Result<T, { code: string; message: string }>): T {
  if (result.isErr()) {
    // Na recusa por falta de questões, a resposta traz TODOS os domínios que faltam, cada um com a sua falta (a tela monta o texto).
    const shortages = shortagesOf(result.error);
    throw new HttpException({ code: result.error.code, message: result.error.message, ...(shortages ? { shortages } : {}) }, statusFor(result.error.code));
  }
  return result.value;
}

/**
 * HTTP -> use case -> HTTP. A tentativa vive no servidor; as respostas seguem os contratos de `shared/contracts`
 * e a questão nunca leva `isCorrect` nem explicação antes da hora. TEMPORÁRIO até o Marco 3.2 (autenticação):
 * o aluno é o de demonstração do servidor (ver `DemoCurrentStudent`).
 */
@Controller('exam-attempts')
export class ExamAttemptController {
  constructor(
    private readonly start: StartGeneralExamUseCase,
    private readonly get: GetExamAttemptUseCase,
    private readonly select: SelectAnswerUseCase,
    private readonly confirm: ConfirmAnswerUseCase,
    private readonly finish: FinishExamAttemptUseCase,
    private readonly result: GetExamAttemptResultUseCase,
  ) {}

  @Post()
  async create(@Body(new ZodValidationPipe(StartGeneralExamRequestSchema)) body: StartGeneralExamRequest) {
    return unwrap(await this.start.execute(body));
  }

  @Get(':id')
  async read(@Param('id') attemptId: string) {
    return unwrap(await this.get.execute({ attemptId }));
  }

  @Put(':id/answers')
  async answer(@Param('id') attemptId: string, @Body(new ZodValidationPipe(SelectAnswerRequestSchema)) body: SelectAnswerRequest) {
    return unwrap(await this.select.execute({ attemptId, ...body }));
  }

  @Post(':id/confirmations')
  @HttpCode(HttpStatus.OK)
  async confirmAnswer(@Param('id') attemptId: string, @Body(new ZodValidationPipe(ConfirmAnswerRequestSchema)) body: ConfirmAnswerRequest) {
    return unwrap(await this.confirm.execute({ attemptId, ...body }));
  }

  @Post(':id/finish')
  @HttpCode(HttpStatus.OK)
  async finishAttempt(@Param('id') attemptId: string) {
    return unwrap(await this.finish.execute({ attemptId }));
  }

  @Get(':id/result')
  async readResult(@Param('id') attemptId: string) {
    return unwrap(await this.result.execute({ attemptId }));
  }
}
