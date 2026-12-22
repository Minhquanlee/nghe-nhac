import {
  EMPTY_PROFILE,
  initialOf,
  parsePhone,
  readProfile,
  shownName,
  toMetadata,
} from './profile';

it('keeps a profile in the data of the account and reads it back', () => {
  const profile = {
    name: 'Lê Minh Quân',
    phone: '0912345678',
    avatarPath: 'covers/avatar-1.jpg',
  };
  expect(readProfile(toMetadata(profile))).toEqual(profile);
  expect(readProfile(undefined)).toEqual(EMPTY_PROFILE);
  // Other things may be there too, and anybody can write anything into their own account.
  expect(readProfile({ email_verified: true, display_name: 7, contact_phone: ' ' })).toEqual(EMPTY_PROFILE);
});

it('sends only what was changed', () => {
  expect(toMetadata({ name: 'Quân' })).toEqual({ display_name: 'Quân' });
  expect(toMetadata({ phone: null, avatarPath: null })).toEqual({
    contact_phone: null,
    avatar_path: null,
  });
});

it('shows the name, or the start of the email without one', () => {
  expect(shownName({ email: 'toi@x.vn', profile: { ...EMPTY_PROFILE, name: 'Quân' } })).toBe('Quân');
  expect(shownName({ email: 'toi@x.vn', profile: EMPTY_PROFILE })).toBe('toi');
});

it('takes the letter from the given name', () => {
  expect(initialOf('Lê Minh Quân')).toBe('Q');
  expect(initialOf('  ánh ')).toBe('Á');
  expect(initialOf('đạt')).toBe('Đ');
  expect(initialOf('😀 cười')).toBe('C');
  expect(initialOf('😀')).toBe('😀');
  expect(initialOf('')).toBe('');
});

it('takes phone numbers however they are written', () => {
  expect(parsePhone('0912 345 678')).toBe('0912345678');
  expect(parsePhone('+84 912.345-678')).toBe('+84912345678');
  expect(parsePhone('(028) 3822 1234')).toBe('02838221234');
  for (const wrong of ['', '12345', 'abc0912345678', '0912345678901234', '09+12345678']) {
    expect(parsePhone(wrong)).toBeNull();
  }
});
