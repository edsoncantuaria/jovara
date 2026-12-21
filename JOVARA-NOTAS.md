# Jovara: notas da renomeação (antes Trivon, antes Alba)

O produto se chama **Jovara** em toda a interface, landing, metadados, manifest, e-mails, título de cobrança, CSV, capturas e documentação. Os identificadores abaixo continuam com o nome antigo de propósito, para não quebrar bancos, volumes e instalações existentes.

## Identificadores internos mantidos

| Onde                                                            | Valor                                                                      | Motivo                                                                      |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Banco: `conversations.status`, `messages.author`, `origin`      | `alba` (atendente respondendo)                                             | Dado gravado em bancos existentes; trocar exige migração de dados.          |
| `DATABASE_FILE` padrão                                          | `data/alba.sqlite` (`/data/alba.sqlite` no Docker)                         | Instalações existentes apontam para o arquivo; mudar o padrão o esconderia. |
| Serviço do Docker Compose, imagem e volume                      | `alba`, `alba:1.1.0`, `alba-data`                                          | Renomear criaria volume novo e vazio.                                       |
| Unidades systemd, usuário e diretórios                          | `alba.service`, `alba-backup.*`, `/opt/alba`, `/var/lib/alba`, `/etc/alba` | Infraestrutura de quem já instalou; documentadas no README.                 |
| Variável de teste `ALBA_FIXED_NOW`                              | `ALBA_FIXED_NOW`                                                           | Só usada por teste e captura.                                               |
| Chave de `localStorage` do idioma                               | `alba:lang`                                                                | Trocar apenas reiniciaria a escolha de idioma de cada visitante.            |
| Namespace global do front (`window.Alba`) e nomes de classe CSS | `Alba`, `.alba`                                                            | Interno ao código, nunca exibido.                                           |

## O que mudou de nome com efeito visível ou operacional

- Cookie de sessão: `alba_session` → `jovara_session`. Quem estava logado precisa entrar de novo uma vez.
- Conta de demonstração: `demo@jovara.test` (senha só no README/seed, nunca na tela).
- Título da cobrança no Mercado Pago, nome do CSV exportado e do backup JSON: `jovara-…`.

## Migração opcional do banco

Quem quiser o arquivo com o nome novo: pare o serviço, renomeie `alba.sqlite` para `jovara.sqlite` (e apague `-wal`/`-shm` depois de um checkpoint), ajuste `DATABASE_FILE` e inicie. Nada no código exige isso.
