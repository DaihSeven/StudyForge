/**
 * Aviso de não afiliação por certificação (REGRAS_DO_PRODUTO, seção 6). O provedor e o nome vêm do guia, pela API: nenhum provedor é fixo aqui.
 * Escrito com "a" (não "à"), que serve a qualquer nome sem depender do gênero do provedor.
 */
export function certificationAffiliationText(provider: string, certificationName: string): string {
  return `O StudyForge não é afiliado a ${provider}. ${certificationName} é uma certificação de ${provider}.`;
}
