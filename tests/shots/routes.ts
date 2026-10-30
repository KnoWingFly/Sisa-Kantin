// Routes captured by `npm run shots`, per role. LISTING_DETAIL opens the first offer on Home.
export const LISTING_DETAIL = 'listing-detail';

export type ShotRole = {
  name: string;
  email: string | null;
  home: RegExp | null;
  routes: readonly string[];
};

export const SHOT_ROLES: readonly ShotRole[] = [
  {
    name: 'public',
    email: null,
    home: null,
    routes: ['/sign-in', '/sign-up', '/no-such-page', '/dev/gallery'],
  },
  {
    name: 'student',
    email: 'student1@demo.test',
    home: /\/student$/,
    routes: ['/student', LISTING_DETAIL, '/student/orders', '/student/impact', '/student/settings'],
  },
  {
    name: 'canteen',
    email: 'kantin-a@canteen.test',
    home: /\/canteen$/,
    routes: [
      '/canteen',
      '/canteen/log',
      '/canteen/menu',
      '/canteen/confirm',
      '/canteen/listing/new',
      '/canteen/predictions',
      '/canteen/settings',
    ],
  },
  {
    name: 'admin',
    email: 'admin@demo.test',
    home: /\/admin$/,
    routes: ['/admin', '/admin/settings'],
  },
];

export const SHOT_SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '1280', width: 1280, height: 800 },
] as const;

export const SHOT_THEMES = ['light', 'dark'] as const;
