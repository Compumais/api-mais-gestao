-- Reclassifica tipoconta do plano padrão legado (seed antigo gravava tudo como 1=Receita).
-- 1 Receita | 2 Custo Fixo | 3 Investimento | 4 Transferência | 5 Custo Variável
UPDATE planocontas
SET tipoconta = CASE
	WHEN codigo ~ '^1([[:space:]]|$)' THEN 1
	WHEN codigo ~ '^2([[:space:]]|$)' THEN 2
	WHEN codigo ~ '^[34]([[:space:]]|$)' THEN 5
	WHEN codigo ~ '^5([[:space:]]|$)' THEN 3
	ELSE tipoconta
END
WHERE tipoconta IS NULL
	OR tipoconta = 1;
