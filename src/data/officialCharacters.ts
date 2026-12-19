const thumb = (url: string) => `/api/thumb?url=${encodeURIComponent(url)}`;

export const steamHeroUrl = (appId: string) =>
  thumb(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/library_hero.jpg`);

export const steamPortraitUrl = (appId: string) =>
  thumb(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900.jpg`);

export const steamLogoUrl = (appId: string) =>
  thumb(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/logo.png`);

export const steamHeaderUrl = (appId: string) =>
  thumb(`https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`);

export interface OfficialCharacterAvatar {
  id: string;
  characterName: string;
  shortName?: string;
  gameTitle: string;
  gameId: string;
  studioId: string;
  steamAppId: string;
  portraitUrl: string;
  heroUrl: string;
  headerUrl?: string;
  logoUrl: string;
  hasOfficialLogo?: boolean;
}

/**
 * Genuine official character portrait renders (not game box cover art).
 * Stored locally under /public/assets/avatars/ for instant, uncropped loading.
 */
export const OFFICIAL_CHARACTER_AVATARS: OfficialCharacterAvatar[] = [
  {
    id: 'arthur-morgan-avatar',
    characterName: 'Arthur Morgan',
    shortName: 'Arthur',
    gameTitle: 'Red Dead Redemption 2',
    gameId: 'rdr2',
    studioId: 'rockstar',
    steamAppId: '1174180',
    portraitUrl: '/assets/avatars/arthur_morgan.png',
    heroUrl: steamHeroUrl('1174180'),
    logoUrl: steamLogoUrl('1174180'),
  },
  {
    id: 'kylian-mbappe-avatar',
    characterName: 'Kylian Mbappé',
    shortName: 'Mbappé',
    gameTitle: 'EA SPORTS FC',
    gameId: 'ea-fc-27',
    studioId: 'ea',
    steamAppId: '4080220',
    portraitUrl: '/assets/avatars/kylian_mbappe.png',
    heroUrl: steamHeroUrl('4080220'),
    logoUrl: steamLogoUrl('4080220'),
  },
  {
    id: 'lucia-gta6-avatar',
    characterName: 'Lucia Caminos',
    shortName: 'Lucia',
    gameTitle: 'Grand Theft Auto VI',
    gameId: 'gta6',
    studioId: 'rockstar',
    steamAppId: '3240220',
    portraitUrl: '/assets/avatars/lucia_portrait.png',
    heroUrl: steamHeroUrl('3240220'),
    logoUrl: steamLogoUrl('3240220'),
  },
  {
    id: 'wukong-destined-avatar',
    characterName: 'Sun Wukong (Destined One)',
    shortName: 'Wukong',
    gameTitle: 'Black Myth: Wukong',
    gameId: 'black-myth-wukong',
    studioId: 'ioi-action',
    steamAppId: '2358720',
    portraitUrl: '/assets/avatars/wukong.png',
    heroUrl: steamHeroUrl('2358720'),
    logoUrl: steamLogoUrl('2358720'),
  },
  {
    id: 'geralt-witcher-avatar',
    characterName: 'Geralt of Rivia',
    shortName: 'Geralt',
    gameTitle: 'The Witcher 3: Wild Hunt',
    gameId: 'witcher3',
    studioId: 'cdpr',
    steamAppId: '292030',
    portraitUrl: '/assets/avatars/geralt.png',
    heroUrl: steamHeroUrl('292030'),
    logoUrl: steamLogoUrl('292030'),
  },
  {
    id: 'leon-kennedy-avatar',
    characterName: 'Leon S. Kennedy',
    shortName: 'Leon',
    gameTitle: 'Resident Evil 4',
    gameId: 're4-remake',
    studioId: 'capcom',
    steamAppId: '2050650',
    portraitUrl: '/assets/avatars/leon_kennedy.png',
    heroUrl: steamHeroUrl('2050650'),
    logoUrl: steamLogoUrl('2050650'),
  },
  {
    id: 'jin-sakai-avatar',
    characterName: 'Jin Sakai',
    shortName: 'Jin Sakai',
    gameTitle: "Ghost of Tsushima DIRECTOR'S CUT",
    gameId: 'ghost-tsushima',
    studioId: 'playstation',
    steamAppId: '2215430',
    portraitUrl: '/assets/avatars/jin_cutout.png',
    heroUrl: steamHeroUrl('2215430'),
    logoUrl: steamLogoUrl('2215430'),
  },
  {
    id: 'aloy-horizon-avatar',
    characterName: 'Aloy',
    shortName: 'Aloy',
    gameTitle: 'Horizon Forbidden West',
    gameId: 'horizon-fw',
    studioId: 'playstation',
    steamAppId: '2420110',
    portraitUrl: '/assets/avatars/aloy.png',
    heroUrl: steamHeroUrl('2420110'),
    logoUrl: steamLogoUrl('2420110'),
  },
  {
    id: 'spider-man-avatar',
    characterName: 'Peter Parker (Spider-Man)',
    shortName: 'Spider-Man',
    gameTitle: "Marvel's Spider-Man 2",
    gameId: 'spider-man-2',
    studioId: 'playstation',
    steamAppId: '2651280',
    portraitUrl: '/assets/avatars/spider_man.png',
    heroUrl: steamHeroUrl('2651280'),
    logoUrl: steamLogoUrl('2651280'),
  },
  {
    id: 'trevor-philips-avatar',
    characterName: 'Trevor Philips',
    shortName: 'Trevor',
    gameTitle: 'Grand Theft Auto V Enhanced',
    gameId: 'gta5',
    studioId: 'rockstar',
    steamAppId: '3240220',
    portraitUrl: '/assets/avatars/trevor_philips.png',
    heroUrl: steamHeroUrl('3240220'),
    logoUrl: steamLogoUrl('3240220'),
  },
  {
    id: 'john-marston',
    characterName: 'John Marston',
    gameTitle: 'Red Dead Redemption 2',
    gameId: 'rdr2',
    studioId: 'rockstar',
    steamAppId: '1174180',
    portraitUrl: '/assets/avatars/john_marston.png',
    heroUrl: steamHeroUrl('1174180'),
    logoUrl: steamLogoUrl('1174180'),
  },
  {
    id: 'cj-gta',
    characterName: 'Carl "CJ" Johnson',
    gameTitle: 'Grand Theft Auto: San Andreas',
    gameId: 'gta-trilogy',
    studioId: 'rockstar',
    steamAppId: '1547000',
    portraitUrl: '/assets/avatars/carl_johnson.png',
    heroUrl: steamHeroUrl('1547000'),
    logoUrl: steamLogoUrl('1547000'),
  },
  {
    id: 'kratos',
    characterName: 'Kratos',
    gameTitle: 'God of War Ragnarök',
    gameId: 'gow-ragnarok',
    studioId: 'playstation',
    steamAppId: '2322010',
    portraitUrl: '/assets/avatars/kratos.png',
    heroUrl: steamHeroUrl('2322010'),
    logoUrl: steamLogoUrl('2322010'),
  },
  {
    id: 'ezio-auditore',
    characterName: 'Ezio Auditore',
    gameTitle: "Assassin's Creed II",
    gameId: 'ac-valhalla',
    studioId: 'ubisoft',
    steamAppId: '33230',
    portraitUrl: '/assets/avatars/ezio_auditore.png',
    heroUrl: steamHeroUrl('33230'),
    logoUrl: steamLogoUrl('33230'),
  },
  {
    id: 'master-chief',
    characterName: 'Master Chief',
    gameTitle: 'Halo: The Master Chief Collection',
    gameId: 'halo-mcc',
    studioId: 'xbox',
    steamAppId: '976730',
    portraitUrl: '/assets/avatars/master_chief.png',
    heroUrl: steamHeroUrl('976730'),
    logoUrl: steamLogoUrl('976730'),
  },
  {
    id: 'lara-croft',
    characterName: 'Lara Croft',
    gameTitle: 'Shadow of the Tomb Raider',
    gameId: 'tomb-raider-shadow',
    studioId: 'square-enix',
    steamAppId: '750920',
    portraitUrl: '/assets/avatars/lara_croft.png',
    heroUrl: steamHeroUrl('750920'),
    logoUrl: steamLogoUrl('750920'),
  },
  {
    id: 'gordon-freeman',
    characterName: 'Gordon Freeman',
    gameTitle: 'Half-Life 2',
    gameId: 'hl2',
    studioId: 'valve',
    steamAppId: '220',
    portraitUrl: '/assets/avatars/gordon_freeman.png',
    heroUrl: steamHeroUrl('220'),
    logoUrl: steamLogoUrl('220'),
  },
  {
    id: 'doom-slayer',
    characterName: 'Doom Slayer',
    gameTitle: 'DOOM Eternal',
    gameId: 'doom-eternal',
    studioId: 'bethesda',
    steamAppId: '782330',
    portraitUrl: '/assets/avatars/doom_slayer.png',
    heroUrl: steamHeroUrl('782330'),
    logoUrl: steamLogoUrl('782330'),
  },
  {
    id: 'chris-redfield',
    characterName: 'Chris Redfield',
    gameTitle: 'Resident Evil Village',
    gameId: 're-village',
    studioId: 'capcom',
    steamAppId: '1196590',
    portraitUrl: '/assets/avatars/chris_redfield.png',
    heroUrl: steamHeroUrl('1196590'),
    logoUrl: steamLogoUrl('1196590'),
  },
  {
    id: 'ellie-joel',
    characterName: 'Ellie Williams',
    gameTitle: 'The Last of Us Part I',
    gameId: 'tlou-part1',
    studioId: 'playstation',
    steamAppId: '1888930',
    portraitUrl: '/assets/avatars/ellie.png',
    heroUrl: steamHeroUrl('1888930'),
    logoUrl: steamLogoUrl('1888930'),
  },
  {
    id: 'joel-miller',
    characterName: 'Joel Miller',
    gameTitle: 'The Last of Us Part I',
    gameId: 'tlou-part1',
    studioId: 'playstation',
    steamAppId: '1888930',
    portraitUrl: '/assets/avatars/joel.png',
    heroUrl: steamHeroUrl('1888930'),
    logoUrl: steamLogoUrl('1888930'),
  },
  {
    id: 'nathan-drake',
    characterName: 'Nathan Drake',
    gameTitle: 'UNCHARTED: Legacy of Thieves Collection',
    gameId: 'uncharted-lot',
    studioId: 'playstation',
    steamAppId: '1659420',
    portraitUrl: '/assets/avatars/nathan_drake.png',
    heroUrl: steamHeroUrl('1659420'),
    logoUrl: steamLogoUrl('1659420'),
  },
  {
    id: 'commander-shepard',
    characterName: 'Commander Shepard',
    gameTitle: 'Mass Effect Legendary Edition',
    gameId: 'mass-effect-le',
    studioId: 'ea',
    steamAppId: '1328670',
    portraitUrl: '/assets/avatars/commander_shepard.png',
    heroUrl: steamHeroUrl('1328670'),
    logoUrl: steamLogoUrl('1328670'),
  },
  {
    id: 'agent-47',
    characterName: 'Agent 47',
    gameTitle: 'HITMAN World of Assassination',
    gameId: 'hitman-woa',
    studioId: 'ioi-action',
    steamAppId: '1659040',
    portraitUrl: '/assets/avatars/agent_47.png',
    heroUrl: steamHeroUrl('1659040'),
    logoUrl: steamLogoUrl('1659040'),
  },
  {
    id: 'solid-snake',
    characterName: 'Solid Snake',
    gameTitle: 'METAL GEAR SOLID V: THE PHANTOM PAIN',
    gameId: 'mgsv-tpp',
    studioId: 'ioi-action',
    steamAppId: '287700',
    portraitUrl: '/assets/avatars/solid_snake.png',
    heroUrl: steamHeroUrl('287700'),
    logoUrl: steamLogoUrl('287700'),
  },
  {
    id: 'cloud-strife',
    characterName: 'Cloud Strife',
    gameTitle: 'FINAL FANTASY VII REBIRTH',
    gameId: 'ff7-rebirth',
    studioId: 'square-enix',
    steamAppId: '2909400',
    portraitUrl: '/assets/avatars/cloud_strife.png',
    heroUrl: steamHeroUrl('2909400'),
    logoUrl: steamLogoUrl('2909400'),
  },
  {
    id: 'dante-dmc',
    characterName: 'Dante',
    gameTitle: 'Devil May Cry 5',
    gameId: 'dmc5',
    studioId: 'capcom',
    steamAppId: '601150',
    portraitUrl: '/assets/avatars/dante.png',
    heroUrl: steamHeroUrl('601150'),
    logoUrl: steamLogoUrl('601150'),
  },
  {
    id: 'yorha-2b',
    characterName: '2B (YoRHa)',
    gameTitle: 'NieR:Automata',
    gameId: 'nier-automata',
    studioId: 'square-enix',
    steamAppId: '524220',
    portraitUrl: '/assets/avatars/2b_nier.png',
    heroUrl: steamHeroUrl('524220'),
    logoUrl: steamLogoUrl('524220'),
  },
];

export const HERO_SPOTLIGHT_STAGES: OfficialCharacterAvatar[] = [
  {
    id: 'gta5-trio',
    characterName: 'Michael, Franklin & Trevor',
    gameTitle: 'Grand Theft Auto V Enhanced',
    gameId: 'gta5',
    studioId: 'rockstar',
    steamAppId: '3240220',
    portraitUrl: steamPortraitUrl('3240220'),
    heroUrl: steamHeroUrl('3240220'),
    logoUrl: steamLogoUrl('3240220'),
  },
  {
    id: 'arthur-morgan',
    characterName: 'Arthur Morgan',
    gameTitle: 'Red Dead Redemption 2',
    gameId: 'rdr2',
    studioId: 'rockstar',
    steamAppId: '1174180',
    portraitUrl: steamPortraitUrl('1174180'),
    heroUrl: steamHeroUrl('1174180'),
    logoUrl: steamLogoUrl('1174180'),
  },
  {
    id: 'fc27-cover-star',
    characterName: 'FC 27 Cover Athlete',
    gameTitle: 'EA SPORTS FC 27',
    gameId: 'ea-fc-27',
    studioId: 'ea',
    steamAppId: '4080220',
    portraitUrl: thumb(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4080220/81210d536b70c14e4cf9725f3f03d82bf64e5e25/library_capsule.jpg?t=1796407205'
    ),
    heroUrl: thumb(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4080220/98909665528dc40a7d43fd3dd6edc8088ed98c44/library_hero.jpg?t=1796407205'
    ),
    headerUrl: thumb(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4080220/ff6a3779f1ca83aae8ad3878454f6c11008ea24d/header.jpg?t=1796407205'
    ),
    logoUrl: steamLogoUrl('4080220'),
    hasOfficialLogo: false,
  },
  {
    id: 'fh6-horizon-driver',
    characterName: 'Horizon Japan Cover Car',
    gameTitle: 'Forza Horizon 6',
    gameId: 'forza-horizon-6',
    studioId: 'xbox',
    steamAppId: '2483190',
    portraitUrl: thumb(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/711e39803402def82a90e1f31578c64744f952f3/library_capsule.jpg?t=1796963323'
    ),
    heroUrl: thumb(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/3eeb9970d8a8b6634d114b43e0edba78a7ee1eb6/library_hero.jpg?t=1796963323'
    ),
    headerUrl: thumb(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/4b9a052f98890bffe6af6ae6b60eab8e382a49b5/header_alt_assets_7.jpg?t=1796963323'
    ),
    logoUrl: steamLogoUrl('2483190'),
    hasOfficialLogo: false,
  },
  {
    id: 'v-cyberpunk',
    characterName: 'V (Night City Merc)',
    gameTitle: 'Cyberpunk 2077',
    gameId: 'cp2077',
    studioId: 'cdpr',
    steamAppId: '1091500',
    portraitUrl: steamPortraitUrl('1091500'),
    heroUrl: steamHeroUrl('1091500'),
    logoUrl: steamLogoUrl('1091500'),
  },
  {
    id: 'kratos-hero',
    characterName: 'Kratos & Atreus',
    gameTitle: 'God of War Ragnarök',
    gameId: 'gow-ragnarok',
    studioId: 'playstation',
    steamAppId: '2322010',
    portraitUrl: steamPortraitUrl('2322010'),
    heroUrl: steamHeroUrl('2322010'),
    logoUrl: steamLogoUrl('2322010'),
  },
  {
    id: 'leon-kennedy',
    characterName: 'Leon S. Kennedy',
    gameTitle: 'Resident Evil 4',
    gameId: 're4-remake',
    studioId: 'capcom',
    steamAppId: '2050650',
    portraitUrl: steamPortraitUrl('2050650'),
    heroUrl: steamHeroUrl('2050650'),
    logoUrl: steamLogoUrl('2050650'),
  },
  {
    id: 'jin-sakai',
    characterName: 'Jin Sakai',
    gameTitle: "Ghost of Tsushima DIRECTOR'S CUT",
    gameId: 'ghost-tsushima',
    studioId: 'playstation',
    steamAppId: '2215430',
    portraitUrl: steamPortraitUrl('2215430'),
    heroUrl: steamHeroUrl('2215430'),
    logoUrl: steamLogoUrl('2215430'),
  },
];

export function findCharacterAvatarById(avatarId: string): OfficialCharacterAvatar {
  return (
    OFFICIAL_CHARACTER_AVATARS.find((item) => item.id === avatarId) ||
    OFFICIAL_CHARACTER_AVATARS[0]
  );
}
