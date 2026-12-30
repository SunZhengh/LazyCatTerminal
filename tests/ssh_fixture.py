"""Optional SSH UI integration fixture. Requires asyncssh; loopback only; no OS accounts/shells."""
import asyncio,asyncssh,secrets,sys,pathlib,json
async def main():
    folder=pathlib.Path(sys.argv[1]);folder.mkdir(exist_ok=True,parents=True)
    secret=secrets.token_urlsafe(20);phrase=secrets.token_urlsafe(20)
    identity=asyncssh.generate_private_key('ssh-ed25519');keyfile=folder/'测试 密钥';identity.write_private_key(keyfile,passphrase=phrase)
    host=asyncssh.generate_private_key('ssh-ed25519')
    class Server(asyncssh.SSHServer):
        def begin_auth(self,username):return True
        def password_auth_supported(self):return True
        def public_key_auth_supported(self):return True
        def validate_password(self,user,pw):return user=='bench' and secrets.compare_digest(pw,secret)
        def validate_public_key(self,user,key):return user=='bench' and key==identity.convert_to_public()
    async def shell(p):
        p.stdout.write('SSH_TEST_READY\r\n');
        buf=''
        while True:
            try:data=await p.stdin.read(1024)
            except asyncssh.TerminalSizeChanged:continue
            if not data:break
            buf+=data.replace('\r','\n')
            while '\n' in buf:
                line,buf=buf.split('\n',1)
                if line.strip()=='exit':p.exit(0);return
                if line.strip()=='ping':p.stdout.write('SSH_ROUND_TRIP_42\r\n')
        p.exit(0)
    listener=await asyncssh.create_server(Server,'127.0.0.1',0,server_host_keys=[host],process_factory=shell,encoding='utf-8',line_editor=False)
    spec={'port':listener.get_port(),'password':secret,'phrase':phrase,'key':str(keyfile),'fingerprint':host.get_fingerprint()}
    (folder/'test.json').write_text(json.dumps(spec),encoding='utf-8');print('SSH fixture ready at loopback',listener.get_port(),flush=True)
    try:
        for _ in range(600):
            if (folder/'stop').exists():break
            await asyncio.sleep(.25)
    finally:listener.close();await listener.wait_closed()
if __name__=='__main__':asyncio.run(main())
