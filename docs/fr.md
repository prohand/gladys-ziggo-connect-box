# Ziggo Connect Box

Suivez votre Ziggo Connect Box (Compal CH7465LG, aussi distribuée par UPC) dans Gladys : les appareils connectés à votre réseau, leur présence, l'état de la box et un bouton de redémarrage. Tout reste sur le réseau de la maison : l'intégration parle directement à la box, jamais par Internet.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Ziggo Connect Box** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

- **Adresse de la box** : l'adresse IP de la box, `192.168.178.1` chez Ziggo (`192.168.0.1` pour la plupart des box UPC). C'est l'adresse que vous tapez dans votre navigateur pour ouvrir la box.
- **Mot de passe administrateur** : le mot de passe de l'interface web de la box, imprimé sur l'étiquette sous la box si vous ne l'avez pas changé.
- **Envoyer le mot de passe en SHA-256** : laissez-le désactivé ; activez-le seulement si la box refuse un mot de passe que vous savez juste (certains micrologiciels récents l'attendent haché).
- **Intervalle de rafraîchissement** : la fréquence de lecture de la box (60 secondes par défaut).
- **Délai d'absence** : combien de temps un appareil doit manquer avant d'être considéré comme parti (180 secondes par défaut, comme Home Assistant). Les téléphones en veille quittent le Wi-Fi un moment : un délai trop court les fait aller et venir.

Enregistrez, puis cliquez sur **Tester la connexion** : le message donne le nombre d'appareils sur le réseau.

La box n'accepte **qu'une session administrateur à la fois**. L'intégration se connecte et se déconnecte à chaque lecture, vous pouvez donc toujours ouvrir l'interface web ; si une lecture tombe pendant que vous y êtes connecté, elle échoue une fois (« Quelqu'un est connecté ») et repart dès que vous vous déconnectez.

## Appareils

Dans l'onglet **Découverte** :

- **Ziggo Connect Box** : nombre d'appareils connectés (total, Wi-Fi, filaires), températures de la box et du tuner, durée de fonctionnement, canaux descendants verrouillés et canaux montants.
- **Un appareil par client du réseau** (téléphone, ordinateur, télévision…), nommé d'après son nom d'hôte ou son adresse MAC, avec un capteur de présence **Connecté** : 1 sur le réseau, 0 après le délai d'absence. Ajoutez les téléphones de la famille pour savoir qui est à la maison.

Les appareils sont identifiés par leur adresse MAC : vous pouvez les renommer dans Gladys sans risque.

## Scènes et tableaux de bord

Déclencheurs :

- **Appareil connecté au réseau** / **Appareil parti du réseau** : filtre sur un appareil et sur la connexion (Wi-Fi, filaire). Variables : nom, adresse MAC, adresse IP, connexion.
- **Nouvel appareil sur le réseau** : un appareil jamais vu auparavant a rejoint le réseau, pratique pour repérer un intrus.
- **Accès Internet modifié** : la box a perdu ou retrouvé son accès à Internet (filtre en ligne / hors ligne).
- **Box injoignable** : l'intégration ne peut plus lire la box (éteinte, en redémarrage, mauvais mot de passe).

Actions :

- **Actualiser la Connect Box** : lit la box tout de suite ; sorties : nombre d'appareils connectés et accès Internet.
- **Un appareil est-il connecté ?** : sorties : l'appareil choisi est-il sur le réseau, son nom et son adresse IP.
- **Redémarrer la Connect Box** : redémarre la box (le réseau est coupé quelques minutes).

Widget de tableau de bord **Connect Box** : nombre d'appareils, température, durée de fonctionnement, liste des appareils connectés, accès Internet et canaux, avec les boutons **Actualiser** et **Redémarrer la box** (le redémarrage demande une confirmation).

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-ziggo-connect-box/issues).
