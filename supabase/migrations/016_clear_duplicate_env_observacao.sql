-- Limpa o campo observacao apenas onde repete exatamente localizacao_sap,
-- mantendo localizacao_sap intacta para todos os ambientes.
UPDATE public.environments
   SET observacao = NULL
 WHERE trim(COALESCE(observacao, '')) = trim(COALESCE(localizacao_sap, ''));
