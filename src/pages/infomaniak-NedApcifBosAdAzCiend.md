---
title: Infomaniak — NedApcifBosAdAzCiend
description: Mon passage du test de recrutement Infomaniak (infomanihack.ch), erreurs comprises.
unlisted: true
---

# Infomaniak — `NedApcifBosAdAzCiend`

Pour postuler chez Infomaniak sur un poste SRE ou réseau, il faut d'abord passer un petit test : [infomanihack.ch](https://infomanihack.ch). Aucune candidature n'est traitée sans lui. Cette page retrace comment je l'ai passé, **erreurs comprises**, parce que ce sont elles qui m'ont le plus appris.

Le nom de la page, c'est le `Candidate Id` qui débloque le premier niveau. Si vous êtes ici, vous savez déjà d'où il sort 😉

```mermaid
flowchart LR
    A["curl sans en-tête"] --> B["« Please specify<br/>header X-Candidate-Id »"]
    B --> C["X-Candidate-Id: bastien<br/>→ indice : DNS"]
    C --> D["dig TXT<br/>candiharvest.infomanihack.ch"]
    D --> E["X-Candidate-Id: NedApcifBosAdAzCiend<br/>→ niveau 1 débloqué"]
    E --> F["Questionnaire<br/>+ script + CV"]

    style A fill:#ede7f6,stroke:#5e35b1
    style D fill:#e1f5fe,stroke:#0277bd,color:#01579b
    style E fill:#e8f5e9,stroke:#2e7d32,color:#1b5e20
```

## 1. Frapper à la porte

Premier réflexe : regarder ce que répond le service.

```bash
$ curl http://candiharvest.infomanihack.ch/
Please specify header X-Candidate-Id !!

$ curl -i -H 'X-Candidate-Id: bastien' http://candiharvest.infomanihack.ch/
HTTP/1.1 200 OK
...
Wrong X-Candidate-Id, keep searching (HINT : DNS might help you 😉 )!!
```

L'indice est clair : l'identifiant attendu est publié quelque part dans le DNS. Le candidat évident, c'est un enregistrement TXT sur le nom même du service.

## 2. Le DNS

Je suis allé le demander directement aux serveurs qui font autorité pour la zone. Après une première tentative sur `ns31.infomaniack.com` (oui, avec une faute de frappe, `dig` m'a gentiment répondu qu'il ne connaissait pas ce serveur) :

```bash
$ dig +short NS infomanihack.ch
ns31.infomaniak.com.
ns32.infomaniak.com.

$ dig +short TXT candiharvest.infomanihack.ch @ns31.infomaniak.com
"NedApcifBosAdAzCiend"

$ curl -i -H 'X-Candidate-Id: NedApcifBosAdAzCiend' http://candiharvest.infomanihack.ch/
...
Congratulations !! You unlocked the first level.
```

Le niveau 1 débloque un questionnaire, la demande d'un script qui automatise ce qui précède, et un lien de dépôt pour les réponses et le CV.

## 3. Le script, ou l'art de se faire piéger par Bash

Ma première version tenait en trois lignes et ne marchait pas :

```bash
#!/bin/bash
ID=`dig @ns31.infomaniak.com candiharvest.infomanihack.ch TXT +short`
echo $ID
curl -i -H 'X-Candidate-Id: $ID' http://candiharvest.infomanihack.ch/
```

Réponse du serveur : `Wrong X-Candidate-Id`. Deux bugs, aucun du côté de curl :

1. **Les apostrophes.** Entre apostrophes, Bash ne développe rien : l'en-tête partait littéralement en `X-Candidate-Id: $ID`. Il faut des guillemets doubles.
2. **Les guillemets du TXT.** `dig +short` rend la valeur entre guillemets (`"NedApcifBosAdAzCiend"`). Même avec la variable développée, le serveur aurait reçu les guillemets avec. Un `tr -d '"'` règle ça.

La version rendue, qui va chercher elle-même un serveur faisant autorité et s'arrête proprement si quelque chose manque :

```bash
#!/usr/bin/env bash
# Récupère le Candidate Id publié en TXT dans le DNS, puis appelle candiharvest avec.
set -euo pipefail

ZONE="infomanihack.ch"
HOST="candiharvest.${ZONE}"
URL="https://${HOST}/"

# Interroger directement un serveur faisant autorité pour la zone (pas de cache intermédiaire)
NS=$(dig +short NS "$ZONE" | head -n1)
[[ -n "$NS" ]] || { echo "Aucun NS trouvé pour $ZONE" >&2; exit 1; }

# +short renvoie le TXT entre guillemets : on les retire
ID=$(dig +short TXT "$HOST" @"$NS" | tr -d '"')
[[ -n "$ID" ]] || { echo "Aucun TXT trouvé pour $HOST sur $NS" >&2; exit 1; }

echo "Candidate Id : $ID (via $NS)" >&2
curl -sS --fail --max-time 10 -H "X-Candidate-Id: $ID" "$URL"
```

## 4. Le questionnaire

### Le SPF d'infomanihack.ch

Mon premier réflexe a été de penser qu'il fallait passer par le mail lui-même, en simulant une session SMTP. Fausse piste : le SPF **est** un enregistrement DNS, un TXT qui commence par `v=spf1`. C'est le serveur qui reçoit un mail qui va le lire dans le DNS ; une session SMTP ne le donne jamais.

Deuxième fausse piste, plus bête : j'ai passé un bon moment à interroger `infomanihack.cf`. Le `.cf`, c'est la Centrafrique, d'où un NXDOMAIN très poli avec le SOA de `cf.`. Au passage, `dig SPF` ne sert plus à rien : le type d'enregistrement SPF dédié est abandonné, tout passe par TXT.

Une fois sur le bon domaine, la liste n'est pas écrite d'un bloc : chaque `include:` renvoie vers le SPF d'un autre domaine, qu'il faut lire à son tour.

```mermaid
flowchart TB
    A["infomanihack.ch<br/>2 adresses en clair<br/>?all"]
    B["spf.infomaniak.ch<br/>13 adresses et plages<br/>-all"]
    C["newsletter.infomaniak.com<br/>aucune adresse<br/>?all"]
    D["amazonses.com<br/>13 plages (Amazon SES)<br/>-all"]

    A -- "include" --> B
    B -- "include" --> C
    C -- "include" --> D

    style A fill:#e1f5fe,stroke:#0277bd,color:#01579b
    style B fill:#fff3e0,stroke:#ef6c00,color:#e65100
    style C fill:#ede7f6,stroke:#5e35b1
    style D fill:#fce4ec,stroke:#c2185b
```

Soit **28 adresses et plages** au total. Le vrai piège est au deuxième niveau : un TXT est limité à 255 caractères par chaîne, donc les longs SPF sont publiés en plusieurs morceaux qu'il faut recoller bout à bout, **sans espace** (RFC 7208, section 3.3). Et la coupure tombe en plein milieu des valeurs :

```bash
$ dig +short TXT spf.infomaniak.ch
"v=spf1 ip4:45.157.188.8/29 ... ip4:128.65." "197.100 ip4:128.65.197.101 ... include:newsletter.infomania" "k.com -all"
```

Lu tel quel, ça donne `ip4:128.65.` et un include vers `newsletter.infomania`, qui n'existe pas (j'ai évidemment essayé). Recollé, c'est `ip4:128.65.197.100` et `include:newsletter.infomaniak.com`. Pour lire un SPF directement recollé :

```bash
dig +short TXT spf.infomaniak.ch | sed -e 's/" "//g' -e 's/"//g'
```

Dernier détail : la politique d'infomanihack.ch se termine par `?all`, une politique neutre. Les `-all` des domaines inclus ne s'appliquent pas au domaine parent : un `include` ne compte que s'il renvoie un succès.

### L'adresse abuse de 185.181.161.0/24

La plage dépend du RIPE NCC, et `whois` sur une IP interroge directement le registre régional :

```bash
$ whois 185.181.161.0 | grep abuse
% Abuse contact for '185.181.161.0 - 185.181.161.255' is 'abuse@infomaniak.ch'
abuse-mailbox:  abuse@infomaniak.ch
```

### Où trouver la configuration DNS sous Linux

- `/etc/hosts` pour la résolution locale ;
- `/etc/resolv.conf` pour les serveurs à interroger ;
- `/etc/nsswitch.conf`, dont la ligne `hosts:` fixe l'ordre de résolution (c'est elle qui fait passer `/etc/hosts` avant le DNS) ;
- avec systemd-resolved, `/etc/resolv.conf` pointe souvent vers le stub `127.0.0.53` : les vrais serveurs se voient avec `resolvectl status`.

### Vim ou Emacs ?

Ni l'un ni l'autre : nano ou micro au quotidien, vim quand c'est le seul éditeur présent sur la machine.

## Ce que j'en retiens

- Relire le nom de domaine avant de chercher plus loin.
- En Bash, les apostrophes ne développent rien : c'est le genre de bug qu'on connaît par cœur et qu'on refait quand même.
- Un TXT long n'est pas une chaîne mais plusieurs : toujours recoller avant d'interpréter.
- Un SPF se lit récursivement, jusqu'aux `ip4:` et `ip6:`.

> J'ai fait ce test en binôme avec mon assistant IA (Hermes), qui a relu mes commandes et mon script et m'a aidé à rédiger cette page. Les commandes ont été tapées et vérifiées de mon côté, et ma lettre de motivation est écrite sans IA, comme Infomaniak le demande.
