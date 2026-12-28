/* eslint-disable no-console */
import { TestNetworkNoAppView } from '@atproto/dev-env';

const network = await TestNetworkNoAppView.create({
    plc: { port: 2582 },
    pds: { port: 2583, inviteRequired: false },
});

for (const name of ['alice', 'bob']) {
    const { data } = await network.pds.getAgent().com.atproto.server.createAccount({
        handle: `${name}.test`,
        email: `${name}@example.com`,
        password: 'secret',
    });

    console.log(`${data.handle} ${data.did}`);
}

console.log(`PLC ${network.plc.url} PDS ${network.pds.url}`);
