-- =============================================================================
-- SIG-Manut — Migration 013
-- Campo observacao em public.environments preenchido com o texto importado
-- (localizacao_sap) para referência e acerto de nomes pela equipe.
-- =============================================================================

ALTER TABLE public.environments
  ADD COLUMN IF NOT EXISTS observacao text;

UPDATE public.environments
   SET observacao = localizacao_sap
 WHERE (observacao IS NULL OR trim(observacao) = '')
   AND localizacao_sap IS NOT NULL;
