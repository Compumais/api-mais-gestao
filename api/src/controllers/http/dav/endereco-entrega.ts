import z from "zod";
export const enderecoEntrega = {
	cepentrega: z.string().max(9).nullish(),
	enderecoentrega: z.string().max(60).nullish(),
	numeroenderecoentrega: z.string().max(6).nullish(),
	complementoentrega: z.string().max(60).nullish(),
	bairroentrega: z.string().max(50).nullish(),
	idcidadeentrega: z.string().nullish(),
	idestadoentrega: z.string().nullish(),
};
