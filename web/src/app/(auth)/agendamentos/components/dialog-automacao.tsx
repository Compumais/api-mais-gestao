import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Controller, useForm } from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Automacao } from "@/services/automacao.service";
import { SubmitEventHandler } from "react";

interface DialogAutomacaoProps {
  dialogAberto: boolean;
  setDialogAberto: (aberto: boolean) => void;
  editando: Automacao | null
  onSubmit: SubmitEventHandler<HTMLFormElement> | undefined
}

export function DialogAutomacao({
  dialogAberto,
  setDialogAberto,
}: DialogAutomacaoProps) {
  return (
    <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editando ? "Editar automação" : "Nova automação"}
          </DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((dados) => salvar(dados))}
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="auto-nome">Nome</FieldLabel>
              <Input id="auto-nome" {...form.register("nome")} />
            </Field>
            <Field>
              <FieldLabel>Função</FieldLabel>
              <Controller
                control={form.control}
                name="funcao"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    disabled={!!editando}
                    onValueChange={(valor) => {
                      const nova = valor as FuncaoAutomacao;
                      field.onChange(nova);
                      if (!editando) {
                        const sugestao = defaultsPorFuncao(nova);
                        form.setValue("nome", sugestao.nome ?? "");
                        if (sugestao.recorrencia) {
                          form.setValue("recorrencia", sugestao.recorrencia);
                        }
                        if (sugestao.horario) {
                          form.setValue("horario", sugestao.horario);
                        }
                        if (sugestao.diames != null) {
                          form.setValue("diames", sugestao.diames);
                        }
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FUNCOES_AUTOMACAO.map((codigo) => (
                        <SelectItem key={codigo} value={codigo}>
                          {LABELS_FUNCAO_AUTOMACAO[codigo]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field>
                <FieldLabel>Recorrência</FieldLabel>
                <Controller
                  control={form.control}
                  name="recorrencia"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unica">Única</SelectItem>
                        <SelectItem value="diaria">Diária</SelectItem>
                        <SelectItem value="semanal">Semanal</SelectItem>
                        <SelectItem value="mensal">Mensal</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="auto-horario">Horário</FieldLabel>
                <Input
                  id="auto-horario"
                  type="time"
                  {...form.register("horario")}
                />
              </Field>
            </div>
            {recorrencia === "mensal" && (
              <Field>
                <FieldLabel htmlFor="auto-diames">
                  Dia do mês (1–28)
                </FieldLabel>
                <Input
                  id="auto-diames"
                  type="number"
                  min={1}
                  max={28}
                  {...form.register("diames", { valueAsNumber: true })}
                />
              </Field>
            )}
            {recorrencia === "semanal" && (
              <Field>
                <FieldLabel>Dia da semana</FieldLabel>
                <Controller
                  control={form.control}
                  name="diasemana"
                  render={({ field }) => (
                    <Select
                      value={String(field.value ?? 1)}
                      onValueChange={(v) => field.onChange(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DIAS_SEMANA.map((label, idx) => (
                          <SelectItem key={label} value={String(idx)}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            )}
            <div className="flex flex-col gap-2">
              {funcao === FUNCAO_ENVIO_FISCAL_CONTABILIDADE && (
                <>
                  <div className="flex items-center gap-2">
                    <Controller
                      control={form.control}
                      name="incluirSintegra"
                      render={({ field }) => (
                        <Checkbox
                          id="auto-sintegra"
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(!!v)}
                        />
                      )}
                    />
                    <FieldLabel
                      htmlFor="auto-sintegra"
                      className="font-normal"
                    >
                      Anexar SINTEGRA
                    </FieldLabel>
                  </div>
                  <div className="flex items-center gap-2">
                    <Controller
                      control={form.control}
                      name="incluirXml"
                      render={({ field }) => (
                        <Checkbox
                          id="auto-xml"
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(!!v)}
                        />
                      )}
                    />
                    <FieldLabel htmlFor="auto-xml" className="font-normal">
                      Anexar ZIP de XMLs
                    </FieldLabel>
                  </div>
                  <div className="flex items-center gap-2">
                    <Controller
                      control={form.control}
                      name="incluirEfdIcms"
                      render={({ field }) => (
                        <Checkbox
                          id="auto-efd-icms"
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(!!v)}
                        />
                      )}
                    />
                    <FieldLabel
                      htmlFor="auto-efd-icms"
                      className="font-normal"
                    >
                      Anexar EFD ICMS/IPI
                    </FieldLabel>
                  </div>
                  <div className="flex items-center gap-2">
                    <Controller
                      control={form.control}
                      name="incluirEfdContribuicoes"
                      render={({ field }) => (
                        <Checkbox
                          id="auto-efd-contrib"
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(!!v)}
                        />
                      )}
                    />
                    <FieldLabel
                      htmlFor="auto-efd-contrib"
                      className="font-normal"
                    >
                      Anexar EFD-Contribuições
                    </FieldLabel>
                  </div>
                </>
              )}
              {funcao === FUNCAO_ALERTA_PENDENCIAS_NF && (
                <>
                  <div className="flex items-center gap-2">
                    <Controller
                      control={form.control}
                      name="incluirNfe"
                      render={({ field }) => (
                        <Checkbox
                          id="auto-nfe"
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(!!v)}
                        />
                      )}
                    />
                    <FieldLabel htmlFor="auto-nfe" className="font-normal">
                      Monitorar NF-e (modelo 55)
                    </FieldLabel>
                  </div>
                  <div className="flex items-center gap-2">
                    <Controller
                      control={form.control}
                      name="incluirNfce"
                      render={({ field }) => (
                        <Checkbox
                          id="auto-nfce"
                          checked={field.value}
                          onCheckedChange={(v) => field.onChange(!!v)}
                        />
                      )}
                    />
                    <FieldLabel htmlFor="auto-nfce" className="font-normal">
                      Monitorar NFC-e (modelo 65)
                    </FieldLabel>
                  </div>
                </>
              )}
              <div className="flex items-center gap-2">
                <Controller
                  control={form.control}
                  name="ativo"
                  render={({ field }) => (
                    <Checkbox
                      id="auto-ativo"
                      checked={field.value}
                      onCheckedChange={(v) => field.onChange(!!v)}
                    />
                  )}
                />
                <FieldLabel htmlFor="auto-ativo" className="font-normal">
                  Ativa
                </FieldLabel>
              </div>
            </div>
            {funcao === FUNCAO_ENVIO_FISCAL_CONTABILIDADE ? (
              <p className="text-xs text-muted-foreground">
                Período padrão: mês civil anterior à execução. Se houver NFC-e
                pendente no período, a automação notifica e tenta novamente em
                6h.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Consulta NF-e e NFC-e com status pendente, rejeitada ou
                denegada e envia notificação no sistema (proprietário e
                usuários financeiros). No máximo um alerta por dia.
              </p>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogAberto(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}