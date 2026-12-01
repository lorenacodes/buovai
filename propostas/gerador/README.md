# Gerador de propostas comerciais

Gera a proposta em **PDF** e em **Word** no padrão visual da buov.ai a partir
de um arquivo de texto simples (`.md`). Toda proposta nova sai igual: capa em
degradê de ponta a ponta, títulos em Lexend Exa, texto em Open Sans, tabelas
com linhas finas, assinatura e rodapé com foto e contato. Os arquivos saem com
autoria "Lorena Cardoso" e sem marcas da ferramenta que gerou.

## Como fazer uma proposta nova

1. Copie `exemplo.md` e preencha o cabeçalho (cliente, título, número, data).
2. Escreva o texto seguindo a mesma ordem de seções do exemplo.
3. Rode:

```
node propostas/gerador/gerar.js caminho/da/proposta.md caminho/da/saida
```

Saem `Proposta <Cliente>.pdf` (para enviar) e `Proposta <Cliente>.docx`
(editável, abre no Word e no Google Docs com a capa ocupando a página toda).

**Não salve propostas reais dentro do repositório:** a pasta `propostas` é
publicada junto com o site. Guarde os `.md` e os arquivos gerados fora dele.

## Formato do texto

| Escreva | Vira |
|---|---|
| `# Resumo` | Título principal (o primeiro da proposta) |
| `## 01 · Seção` | Título de seção |
| Texto comum | Parágrafo |
| `**negrito**` | Negrito |
| `**Condições**` sozinho na linha | Subtítulo |
| `- item` ou `1. item` | Lista |
| Tabela com `\|` | Tabela; se a última coluna se chamar "Valor", os valores ficam à direita, e uma linha `**Total**` fica destacada |

A tabela de assinatura e o rodapé entram sozinhos no final.

## Como escrever

- Fale direto com o cliente ("você"), com as palavras que ele usou na conversa.
- Ordem das seções: Resumo (o que é, prazo e valor), O que você pediu, Como vai
  funcionar (passo a passo e um exemplo do resultado), regras importantes,
  O que está incluído e o que não está, Prazo, Investimento, Para aprovar.
- Deixe claro o que fica fora do escopo e qualquer coisa que dependa do cliente.
- Sem travessões, superlativos, urgência ou promessas que não dependem de você.
- Números de exemplo precisam ser identificados como exemplo.
- Em Investimento, a forma de pagamento é sempre "**Pagamento:** a combinar."
- Nunca coloque validade da proposta (nada de "Proposta válida até...").

## Requisitos

- Node com Playwright (`npm install` na raiz do repositório).
- Python 3 com `python-docx` e `pypdf` (`pip install python-docx pypdf`).
- Internet para carregar as fontes do Google Fonts na hora de gerar.
