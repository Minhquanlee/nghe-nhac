import {
  EMPTY_PROFILE,
  formatTypedDate,
  initialOf,
  parseBirthday,
  parsePhone,
  readProfile,
  showBirthday,
  shownName,
  toMetadata,
} from './profile';

const TODAY = new Date(2026, 11, 22);

it('keeps a profile in the data of the account and reads it back', () => {
  const profile = {
    name: 'Lê Minh Quân',
    birthday: '2004-02-01',
    phone: '0912345678',
    avatarPath: 'covers/avatar-1.jpg',
  };
  expect(readProfile(toMetadata(profile))).toEqual(profile);
  expect(readProfile(undefined)).toEqual(EMPTY_PROFILE);
  // Other things may be there too, and anybody can write anything into their own account.
  expect(readProfile({ email_verified: true, display_name: 7, birthday: ' ' })).toEqual(EMPTY_PROFILE);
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

it('puts slashes into a date as it is typed, and lets them be deleted again', () => {
  expect(['0', '01', '010', '0102', '01022004', '010220049'].map(formatTypedDate)).toEqual([
    '0',
    '01',
    '01/0',
    '01/02',
    '01/02/2004',
    '01/02/2004',
  ]);
  expect(formatTypedDate('01/')).toBe('01');
  expect(formatTypedDate('1-2-2004')).toBe('12/20/04');
});

it('understands only birthdays that can be true', () => {
  expect(parseBirthday('01/02/2004', TODAY)).toBe('2004-02-01');
  expect(parseBirthday('29/02/2024', TODAY)).toBe('2024-02-29');
  expect(parseBirthday('22/12/2026', TODAY)).toBe('2026-12-22');
  for (const wrong of ['', '1/2/2004', '29/02/2023', '31/04/2004', '01/13/2004', '00/01/2004', '23/12/2026', '01/01/1899']) {
    expect(parseBirthday(wrong, TODAY)).toBeNull();
  }
  expect(showBirthday('2004-02-01')).toBe('01/02/2004');
  expect(showBirthday(null)).toBe('');
});

it('takes phone numbers however they are written', () => {
  expect(parsePhone('0912 345 678')).toBe('0912345678');
  expect(parsePhone('+84 912.345-678')).toBe('+84912345678');
  expect(parsePhone('(028) 3822 1234')).toBe('02838221234');
  for (const wrong of ['', '12345', 'abc0912345678', '0912345678901234', '09+12345678']) {
    expect(parsePhone(wrong)).toBeNull();
  }
});
