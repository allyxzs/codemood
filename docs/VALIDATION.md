# Validação da versão 1.1.0

Verificações realizadas em 12/12/2026, antes e depois das mudanças (base 1.0.0: 31 testes, typecheck e build aprovados).

| Verificação                          | Resultado                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 61 testes automatizados              | Aprovados (31 originais + 30 novos, um por correção/novidade)                                                                                                                                                                                                                                                |
| TypeScript em modo strict            | Aprovado                                                                                                                                                                                                                                                                                                     |
| Build Next.js de produção (servidor) | Aprovado; smoke test local: `/` 200, sessão sem OAuth, erro de entrada e login 503 sem credenciais, cabeçalhos de segurança presentes                                                                                                                                                                        |
| Build estático (`build:static`)      | Aprovado; `out/` servido sob `/codemood/` e exercitado em Chromium headless                                                                                                                                                                                                                                  |
| Checks headless (estático)           | 25/25: números da demo, distribuição, autores/ritmo, busca sem acento e por repositório, filtro por humor, paginação, detalhe, downloads CSV/JSON/PNG (1200 × 630), comparação, destaques, aviso de OAuth, importação e erro 404 com API simulada, tema claro, zero erros de console, overflow zero a 390 px |
| Sondas de classificação              | Frases PT/EN executadas antes/depois: dicionário, negação, ironia, substrings falsas (`template`, `unhappy`)                                                                                                                                                                                                 |
| Sessões cifradas                     | Round trip, nonce distinto e rejeição de adulteração testados                                                                                                                                                                                                                                                |
| Erros GitHub                         | 401, 403, 404, 422, 429 e 500 com respostas simuladas; cota esgotada informa a renovação                                                                                                                                                                                                                     |
| Paginação e amostras parciais        | Testadas com respostas simuladas, incluindo duplicados e itens malformados                                                                                                                                                                                                                                   |

Números determinísticos da demo (independem da data): 322 commits (204 + 118), boas vibrações 27% (87), dias difíceis 36% (115), energia caótica 18% (58); distribuição Feliz 47, Orgulhoso 40, Neutro 62, Frustrado 73, Caótico 58, Cansado 42; 68 dias ativos e sequência de 68 dias; autores `you` 241 e `alex` 81.

## Limites honestos da validação

- A importação no modo estático foi exercitada com a API do GitHub **simulada** (interceptação no navegador headless), porque o ambiente de validação não garante rede externa. O caminho de código é o mesmo `importRepository` usado pela rota de API; a conferência contra a API real acontece na verificação ao vivo pós-publicação.
- O fluxo OAuth completo depende das credenciais do OAuth App e não foi exercitado contra uma conta real. Os testes de criptografia não equivalem a uma auditoria de segurança.
- Capturas e GIF do README são do aplicativo real rodando (build estático local, dados da demo).

## Roteiro rápido de conferência manual

1. Abrir o app, alternar temas e percorrer Visão geral, Comparar projetos e Melhores commits.
2. Conferir os números da demo acima e o painel “Quem conta essa história”.
3. Importar um repositório público válido (URL, `owner/repo` ou URL de branch) e testar uma branch inexistente.
4. Testar filtros, busca sem acento (`cafe`), busca sem resultados, limpar filtros e navegar pelas páginas.
5. Abrir um commit, conferir as expressões identificadas e exportar o cartão.
6. Exportar a timeline, o JSON e o CSV; conferir os arquivos baixados.
7. Recarregar para verificar a persistência e remover um projeto.
8. Em uma janela estreita, conferir navegação inferior, campos e rolagem da tabela.
9. Com OAuth configurado (versão com servidor), conectar a conta, importar e sair.
