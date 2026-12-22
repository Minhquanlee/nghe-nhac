import { Asset } from 'expo-asset';

import { noCoverUri, prepareNoCover } from './noCover';

const makeFile = jest.spyOn(Asset.prototype, 'downloadAsync');

function makesFileAt(localUri: string) {
  makeFile.mockImplementationOnce(async function (this: Asset) {
    this.localUri = localUri;
    return this;
  });
}

it('has no address until the picture is a file, and does no harm when that fails', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  makeFile.mockRejectedValueOnce(new Error('no space'));
  await prepareNoCover();
  expect(noCoverUri()).toBeUndefined();
  expect(warn).toHaveBeenCalledTimes(1);

  makesFileAt('file:///cache/no-cover.png');
  await prepareNoCover();
  expect(noCoverUri()).toBe('file:///cache/no-cover.png');
});

it('never gives the player a mere name, which would keep the song from playing', async () => {
  makesFileAt('assets_nocover');
  await prepareNoCover();
  expect(noCoverUri()).toBeUndefined();
});
