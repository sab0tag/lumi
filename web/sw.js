// Гра без мережі. Поки мережа є, файли завжди свіжі з сервера; коли її немає — із запасу на пристрої.
// Перелік між позначками складає `npm run offline`; без нього тести не пройдуть.
/* files:start */
const VERSION = 'fe0f6763c73f';
const INTEGRITY = {
 "assets/beasts-lo.glb": "sha256-00EtO70O6rUJcr6CLYyRMwnpUdNPaHe0h/vhQpk0oyk=",
 "assets/beasts.glb": "sha256-JkXT9H1HnRmi726FaM4sN/VvagwmqQqBcYqqa6bbt8s=",
 "assets/bunny.glb": "sha256-iR6V4zVu02b8BvjSAWkS6qt0AA2TmGaO3G7W84sHBlI=",
 "assets/cover-tall.jpg": "sha256-gzfuUG+CzQhQRjWXbexDM6fRNUn+3L4PE1bgVJYDabQ=",
 "assets/cover-wide.jpg": "sha256-gq5dVoTCfl9l/Sl1EhHvkyKn2ElYHP/9s+8l0zE42Qc=",
 "assets/factory/lotus.glb": "sha256-FYhDAvZx3oLHsUMAl2xtkpIerdqK054ZL4ryDfmGUoI=",
 "assets/factory/owl.glb": "sha256-1Uj9nyBVVGgi7o4PqTeh4k8+Z2bE+Z8bkKar8CeebmY=",
 "assets/homes-lo.glb": "sha256-3zCh3QTGk+nNLKTQpmjzNAkb38FLGGeeeYlikb3jwVQ=",
 "assets/homes.glb": "sha256-I2SL4PmnUe2rkboOu/tkKhSH+a7o7RfyZRROsHtL9n4=",
 "assets/house.glb": "sha256-cMBTVZZbyFe1h5LV0KpBxdLHwQNhOW924CQXZzO/S6E=",
 "assets/icons/180.png": "sha256-ArXOQyoNOGMyaw1/jXvJxGTYu/8f1UGvP73+9SagOAk=",
 "assets/icons/192.png": "sha256-CVZG+a3a/5wmVPWg0ueASRaDTXeBTi0g8awiNLqs8RY=",
 "assets/icons/512.png": "sha256-yYfrbJDq2kBs+FuGd6VAGmw6Uw5zHQoEPPSJFwEPVVA=",
 "assets/nature.glb": "sha256-lfMZFk38Can8OT0yOHMUL8151Xr6FzLoPsYasBrCK4w=",
 "assets/proto-cliff-lo.glb": "sha256-e+IaTQ/oVGzqmtQMfeGFLGc+YB6V7cjiqi3MQ5G2uR4=",
 "assets/proto-cliff.glb": "sha256-67+wCzOidR88ERFRjfsq2YZoF8zloODJ/D5aJ3k6AgM=",
 "assets/proto-oak-lo.glb": "sha256-gZuX5EFemFwiYklCeWIt25vkFM/FgQEtt2SKnClyX0A=",
 "assets/proto-oak.glb": "sha256-BllLjQUyPVdtx0nS7VrOLVuRUofWy3Ue6eAjrjB+nd0=",
 "assets/proto-trees-lo.glb": "sha256-A2xR6kZS4wX2P6PxczRuxepHphJ5XqLvdI1XNceKa5A=",
 "assets/proto-trees.glb": "sha256-KaMRjkqo7EdXOktANlHgp5XiS+nNQhQWWD/ITbGirIA=",
 "assets/tree.glb": "sha256-I/VU0Lvuo5HvLNjeHxvCvREReYiBlDzCo/FwWBvkgeM=",
 "assets/voice/00vm0cv.mp3": "sha256-TQ9S6YTcXGYWbZc2sS/A66WENKEQd0EukPGYlKPQpdw=",
 "assets/voice/024mqpd.mp3": "sha256-4sp6YGUEMoe3MGbMcazS+uhXsvqSbGLcpDMklX31GTQ=",
 "assets/voice/0665g6v.mp3": "sha256-XMIMwRmw0gEp8PYWVOKTjKr5Oi+BMAL56knNVKOSS98=",
 "assets/voice/06dhpla.mp3": "sha256-izjTEzJNXpVsotEdjWe2WN5RFKpHzIEuekDbwLz7MCY=",
 "assets/voice/073doft.mp3": "sha256-K8qC6nlcHQX5u4jEN7RVac770nNmucE6SojPdvdOhHQ=",
 "assets/voice/07cnr30.mp3": "sha256-x1I+EwLqNahvdTZEGivPBaJPwdU8tMfzT8U7TxovD6g=",
 "assets/voice/0bhde18.mp3": "sha256-c+q/rP59WdL/higy2HMtugYrpbspzKfX0YgfpzySRFU=",
 "assets/voice/0fusjbo.mp3": "sha256-MgEgR44uyq1Kh96ImgOkOkvn15qGUbkg+Ma31o7Pjrw=",
 "assets/voice/0gdlnb7.mp3": "sha256-ZUJQrFlpiZpJYeJES3P+UgQuABvFvrZboZKClq3ojeM=",
 "assets/voice/0gqsar3.mp3": "sha256-jf5e2kyPNPK0mc58WKyvmmlZG1g5nNsuSFrtX30MfMI=",
 "assets/voice/0h9pypm.mp3": "sha256-txczTVsvJ2D/LaVryk9SPkWXpP2zdWlK0dmdptgDWys=",
 "assets/voice/0hx1zmb.mp3": "sha256-h98WZ85x3/K/vij/S+OLyC8Qtv6mQ+p1tgH65iZ8wLQ=",
 "assets/voice/0i86wtr.mp3": "sha256-OTY2Jj4AfICV9F0tRZbrNUMCrlLkwCpJHKILMXfzL1I=",
 "assets/voice/0it6nkx.mp3": "sha256-dRYCRIsppRyMqtJIsxwiG+1qST2Hm5+cr5t7vdQKzGA=",
 "assets/voice/0iuhput.mp3": "sha256-pA00m+bXChatWjWZERpsjGPS0yj0bjoRKJz71zrc+eE=",
 "assets/voice/0kqhmcw.mp3": "sha256-pWDzVP/AM9jyz1ytCDzJEn+AaxpxmpZgPjjeHBwbRuw=",
 "assets/voice/0m6d5sn.mp3": "sha256-eLMhwtfl5Y6KSCXv9CxB4BPmy9EmErbx4VeV10n1ESM=",
 "assets/voice/0maly5y.mp3": "sha256-Wg0byxIGEr4LAZLpVUHPCTvGoThOpiTkZc6dHyXDSsw=",
 "assets/voice/0ne39cm.mp3": "sha256-Zq1/Mn7HMtUMcL161aO/QKRcI8cN6LhyaNiJ7KnNuuk=",
 "assets/voice/0p09a7b.mp3": "sha256-IOSltgy6SEgMA989E11yCoIjmvBHdCb1X6NVO2L4xJc=",
 "assets/voice/0pzjgxn.mp3": "sha256-FVa7MBU0o/TIhNAF6dpE1Bu8x6MfEQbZ0jM27HFBo3M=",
 "assets/voice/0uvalxt.mp3": "sha256-9zhbTBQPX/bd1IfL32IwaiEvocgtSug3+dpj/GTS5iw=",
 "assets/voice/0v2w2hb.mp3": "sha256-NWgJEtHXU+BT2Io4KtC/2Zunowp8Wd72phzucss0JH8=",
 "assets/voice/0v2w3ys.mp3": "sha256-si2ebhPS1pqUME6DBrFDfH3juVu9/IKQwmA6/NCY40k=",
 "assets/voice/0wkhtgn.mp3": "sha256-cmOECYVpNZN7WghouyW9XuXsB1AKkHdU2QWK+lxHNTs=",
 "assets/voice/0y0ghe2.mp3": "sha256-Rkb3e9ve8g77tpgz50LMKOdBV9HBPDFyG+FtosAEtLs=",
 "assets/voice/0yodwub.mp3": "sha256-+TFp08dvckYaIp+CfUQimo2USvAIN0bsFxY3Xn+jqx8=",
 "assets/voice/0z5y9d8.mp3": "sha256-CRNlGAU//7wmNGhx3XyhCY7yxchp+HLguLHAdHvqdfk=",
 "assets/voice/14ulaga.mp3": "sha256-Zd4k+rUsnlKCPRygPlcprBNOezMjcKR8OFFRXuVfagM=",
 "assets/voice/17e2y3h.mp3": "sha256-4EdTHOlO/TR822SK0DtXKew9nX+ucXTP3eUrq7PtxM0=",
 "assets/voice/1dz8bwf.mp3": "sha256-JZm+3xv9ObxdiP7ita9LgJVYrNpafvhWnCFlNx+5L0M=",
 "assets/voice/1ggwion.mp3": "sha256-dIU1ImVhrTtfi/j6PekIzsOEJ77W59VoXP3nl/H8JKw=",
 "assets/voice/1idbrx2.mp3": "sha256-0iCyYt+UX7i6P6v8iKJA98DT+JY3bizXnk1aRCZlpxw=",
 "assets/voice/1ii2u94.mp3": "sha256-qRNZqyxUJKXYiCImr1uqqKUYDauoZjbGdfPakNtYyCI=",
 "assets/voice/1irdj5z.mp3": "sha256-pn+dsqDuY0lXA5u89rTqxeXVMODDTMfmRuQlu/7ceAw=",
 "assets/voice/1j9dhle.mp3": "sha256-u0WIo/5mIgCvLQ/U38RlNLSIACRDnfLx9fvh/yqvsl8=",
 "assets/voice/1lfe0x3.mp3": "sha256-l0WkHVwPGLegSfhTMT/b/U1I6TtMEecmygLEIvSaINo=",
 "assets/voice/1ned9kj.mp3": "sha256-WkNB3Kj7Eiagfn993eI80Mew7fh9UKljClqK3dXSSDk=",
 "assets/voice/1obsk78.mp3": "sha256-dWc0IuSZAlNkINR5+TBzt2AJJaLAdBCjj+wsw7rtJiI=",
 "assets/voice/1st2pj5.mp3": "sha256-8a2kExqgR9oTac4KTb87o84ciNvM77a1OipxrsRy4ig=",
 "assets/voice/1t6u8r2.mp3": "sha256-mLaOwWEt702cyoDuGgfvslDKDPODJFRaJy1TNdrOjlM=",
 "assets/voice/1w9hr2i.mp3": "sha256-/9yDCbsWSd5eUpZxEDIRE9PjDw9FqrLUf79PD0AAuwg=",
 "assets/voice/1yvbvec.mp3": "sha256-q4XHZCjJLMu168+mjxDlLUc3i/OXXdA2z/AjKz1LAWo=",
 "assets/voice/lines.json": "sha256-M3sHl4LD1dnBJ4dFYr/xmCKvNDDbqiPjne50BpZn24w=",
 "atlas.html": "sha256-p85BYJepz9qs6AAqFGi8HXq/5aq+s7CkSjffz1G6xJs=",
 "forest.html": "sha256-Vb2gZsne8AFBPMHVhP+hXPj9RbQxOxpGxVJBYZlMMIA=",
 "index.html": "sha256-PCIIKxE4SddLivPY603B1QkBRsshkLp4xXNQKDfYf9g=",
 "js/adaptive.js": "sha256-7rKo67j5ydxbzdRlppcyqRy/IrKJNAvJUXfG/9rlme8=",
 "js/atlas.js": "sha256-7ezT1nL6iXb2IRZnFGl/wnzTRXgVSaG386CAH6Hh4hU=",
 "js/audio.js": "sha256-KHW/8pAVdskpJFxkmBLWyWhZ9Oly17MWgIjhPyi+lNU=",
 "js/beast-shapes.js": "sha256-iJfwrInfxk87JeFoq69tramtJ9aax3BR04DVzWatf6I=",
 "js/beasts.js": "sha256-d1tvfPKTcpdUJRdmeRdhd3NjtUrKW/ReLAdgJSsiFZg=",
 "js/biome.js": "sha256-hKrQ36C9jXCdYNLbcTsdodqD+E++KtG3MtPwGsHrCYE=",
 "js/book2-hud.js": "sha256-m4UC7CqQaDX9iBSB2cRj0z0j/suNAmnDRZ/oGQlAS9U=",
 "js/book2-save.js": "sha256-6O8MjNeZfRH+d+qOTg++wvuOny8JvlqIvZy6qnuA1Vo=",
 "js/bunny.js": "sha256-XjpRjL+XNfhHJSSlFX597sgRSn+2Iwcrcji/qVu0+90=",
 "js/camera.js": "sha256-48nejPNe1UJ3qsaTuo3vYCU4rVbKnaj2n2vaaITkR6s=",
 "js/catalog.js": "sha256-+wfuEwQNlOwoSDLb0cYOHXe/rWma6ZpJQT97+owuJNU=",
 "js/chapter-view.js": "sha256-A6d/0hPSdXceBwCvfBvvatFdNU5kTNaB2jF3+sU2AKo=",
 "js/chapter.js": "sha256-hBIIjNvUBc3oaStcLs0qNoOeLymSVSq16AU9IYJ6F54=",
 "js/config.js": "sha256-u+irJzegY/ARpTpePb8RgV3ITxchUKjgPGDcKvxEW+E=",
 "js/debug-gate.js": "sha256-FBUtbvOuTbHqUeTUD4BkkNnUFkGzKss74rpBobc5jRY=",
 "js/debug-menu.js": "sha256-iv76RvnUBfrYYa5fm/99ofbDkHUDCtxsdHn1MQQPkno=",
 "js/debug-params.js": "sha256-A/s1CZNr75pK5ATMCJ8bGr3Zzxr2XR8j8TtHc2y6gHc=",
 "js/environment.js": "sha256-BF9nmya3dCuNaGGu84oxFRTN2vvpM/Z85mR6AB4LtoY=",
 "js/factory.js": "sha256-+PeV4Zv+va20xDWz4eDcK5Li9+qQ5uTIDR1H52HM6mI=",
 "js/flight.js": "sha256-4jz/8Y0vBzvUwLCA/UWRvunpvCBQX+Q6tGZA3FDdlqI=",
 "js/foliage.js": "sha256-b9iEmV/vlnh0dOinQ453KOZeuyh3N0WbR4ridrs2/EM=",
 "js/ford-access.js": "sha256-uk3aEKTMHct12BLsYuNrYDKAT9JSeZLYa6aeiQsIamY=",
 "js/ford-main.js": "sha256-uPe4VmfQetOpvcPGkUFvkee/dQSy4xmM9OK8+LaDjg0=",
 "js/ford-pulse.js": "sha256-kglv32bICgHrHev7kxwdIn15i3a1I/fg+vgWZOazay0=",
 "js/ford-view.js": "sha256-l3SsENF92s80oPOZM0K+EIngou2Ko8kjCkJHHtBpVTU=",
 "js/ford-world.js": "sha256-RUCqkxQSt+m7bqIWyWleIpCPPJZ28iuA0ze5XLmfbaE=",
 "js/ford.js": "sha256-Z+CoGAXnwjf7Sd7g7KsYsQx2hXYnP0wUtuCTbLR4CnE=",
 "js/forest-main.js": "sha256-iwz9U3868CsQjXiPlj1GH6JVZNcO9AQcKx8Z/Cy/xb8=",
 "js/forest-view.js": "sha256-9Z5C2H8pXexx1MNsxEhUYn3vIorFg49WtpFifqGXW18=",
 "js/forest-world.js": "sha256-gq3ahdk/5SMqeXvpMW6Zl2ETcY49qjsFljA5x27pDyw=",
 "js/forest.js": "sha256-bRVMg0KWQLLGPXWyXcFCwDVGi3JErImDxrHYcjphCcc=",
 "js/friends.js": "sha256-VFBY1N6yqaSf8pOTf+sEFplHPrWl3qPjFGEITRSh4oc=",
 "js/gait.js": "sha256-1oAKfXXb+tK8SZCjAmDeoZ0J1CxHpZmquhc1BvtEaX0=",
 "js/gate.js": "sha256-oZjYS8ormR7H5R6ErnJV+H7y1Qp2LD2OGbMO13yhMFA=",
 "js/gfx.js": "sha256-UGQ50QnnSOpFlyeQxm0D7Nka3dT+u+H7NrKBfhVmyvs=",
 "js/guide.js": "sha256-3N6ys4/IvTS72UoR0AYuBZ/99F0jQPfa9GlrO0+TtcU=",
 "js/hear.js": "sha256-L6x955V1qwbsv+wFj1yqwVFgy4qxzo+YzOaXqdL2DzY=",
 "js/heart-main.js": "sha256-cuhYwyPbIxYTBebNW+pYTP6MpFp7W59/+uVlYKT6A0Q=",
 "js/heart-view.js": "sha256-s0e/FupQPqMmCkRNZ9JKLxnXjgKSTF/4BpQdsr/XwoA=",
 "js/heart-world.js": "sha256-XXf7gNEbG7TwuVN9XVRrADZ5bCh5/di+iY4HQOLQMOo=",
 "js/heart.js": "sha256-mqT3ih8JpbVCkJt/iBz4B9u1yFU6QMtuvHYlRjtCsYw=",
 "js/homes.js": "sha256-0puLGN/bgtHSV+Q++CxgL6sPW1HxQmQSViqLshyzTAs=",
 "js/hud.js": "sha256-rOL01X6R9RsaAjNriJ218WOEffauRe+rwACQL/oB/AA=",
 "js/icons.js": "sha256-MCvYCoq8sg6QCFsugsyczXq1G4M8SjQ0QNWa7w6EB9s=",
 "js/input.js": "sha256-y5qETWoeLljCe9uqnYeMrIhDzM9jibM88SvmSWjL49U=",
 "js/isles-main.js": "sha256-7QxozThU5iYmn3cDhTotgmPJr362CAz9F0MJajL5GBM=",
 "js/isles-view.js": "sha256-Ge1S0UyarlmV4UmvupDgtwxZKq2ijj2y9fUy0nmcOtA=",
 "js/isles-world.js": "sha256-M7AfYgiP0fXhcDQVq9nNKV8yVxPOlHLlPtuvHnALomY=",
 "js/isles.js": "sha256-MvPc40HzGzgOh3DKCt1Da/aUGArdi+tik9fX/kht6os=",
 "js/lake-main.js": "sha256-fhBCVjC2Lb16waGxJlYDXkJls0+l5851vPOwylK95Oo=",
 "js/lake-view.js": "sha256-4gsEtnzj5VaSaI5LfFX2pLoffOGVRj8V2uYYGLypwrQ=",
 "js/lake-world.js": "sha256-PieA8cPnuwT5ExV/Wq+Yd4nHNBDXeU+nyA6F4JVCrzY=",
 "js/lake.js": "sha256-GLshgq4zxjfHIMgxborvHGWWgXbl83L0ahZI1WLZJzU=",
 "js/layout.js": "sha256-cQ9WflQQAA4V/Fg6ys8hspkB5Z+zlZMcgSp/Xgai2r4=",
 "js/lighting.js": "sha256-VYdw7ABUlaZdXsIQY6AXdjuKy2ZFPcspUe8UjTGR144=",
 "js/loader.js": "sha256-KR4nesHDjSg1i498HN/mwdM8rLCMwjHndc3tCNhYyrs=",
 "js/lush.js": "sha256-jHBsAhmufiBNo/tRp65WMafxp0hKZXsFAXqZKgHxlSI=",
 "js/main.js": "sha256-SsPhZ2K90wEKlxxEjvFdcCsKP1n4KA/TeI7ZZawJpcQ=",
 "js/map-shell.js": "sha256-KJ79byTIdDSO+xegSFcTnIZHQrt52CsPTsN5a41WE4I=",
 "js/memories.js": "sha256-qo93FUQitce0dNsOkluuPlc+vkNMHzYR+296atbryNY=",
 "js/mission.js": "sha256-khE3xZaSSclhRUt9Sy6pD2l5ARdix3UHQmp0LeyvS6I=",
 "js/nature.js": "sha256-UGxfRGBf+nM+DEX1mtL+upcoAJ6NetB4WNzBCpYaFiE=",
 "js/night-main.js": "sha256-23/p679TQsxKblhDWiKiF9rXaOSsRU5Fxh7EwlWio0E=",
 "js/night-view.js": "sha256-uzU8FDDvk947ka+DD0toSeaxmuGd3FXXy5ecHrxP7qY=",
 "js/night-world.js": "sha256-ANLyEeMXA1TabiBJcZObsrQOxvpJX3lwY2xnIn/2KU0=",
 "js/night.js": "sha256-+aHtuTeNAgxcP07vvZ8pfG5iV8g+y5duX9IbeB1Rftg=",
 "js/offline.js": "sha256-rP9+PAY2XZFXlg5zBrZq8Qfd1bDwXKfgFeET8GKGswk=",
 "js/places.js": "sha256-74o4q1sWxHQsmNjG66YUmheflEjVU4yvkVTQC3j8oKc=",
 "js/player.js": "sha256-Y6n0OCvWzTp8N9VJiZxpG7abletZRmtZd4b2GDt0L4I=",
 "js/post.js": "sha256-FjGRo9/vZrn6tLcKs/2JO+gRMHx4h6jItfLjoLoOdEU=",
 "js/proto-trees.js": "sha256-cE8fhsJEcTEisLh9yy/CPqFLznPxbx/RcJrmNoAtSJE=",
 "js/quality.js": "sha256-9GY4iZt6GnMDE5QlrhEBQqZN7yc7GL+8pSkAplat3Zo=",
 "js/report.js": "sha256-37slHh7LlHd7JmZq/uxoRSmacBfXihwYF+oP8f4yRHs=",
 "js/resonance.js": "sha256-XVmLrglNYwv2nbcfJbZQL5RplRlyX6ST9Wa7msuoQkM=",
 "js/rig.js": "sha256-tHsNPixesytnsn8QCbNBrqiG3H0tlQjewPOrZLALG1Y=",
 "js/road.js": "sha256-wDfpETENXV8b/a1r0cjTqlJpd5rQxl05SWqoT3Y+r+E=",
 "js/save.js": "sha256-jV7KA8Xb39DlqJtITKBqRABHmsX8MFZLsxr4CX0d3Nc=",
 "js/scenery.js": "sha256-1qp3yG0IRqEYBalOxm40NQhmoFa9QISrGHYKggTRQeA=",
 "js/site-access.js": "sha256-P1n/rxwj8NfPOfQ8JZ3EwVuRdv0b2mc3zVf8W48Ab2Y=",
 "js/site.js": "sha256-l1FMoQnsCEd7gN4cPmHKY9aPs2JhrdPa7j7iJDFk0OQ=",
 "js/slice-heights.js": "sha256-iYKFt2YNQNmrikHukBqzbICCTg49a6M762XxUFB/TiI=",
 "js/slice-play.js": "sha256-Lcy5sOuFpYbzhqBHZD5oOLKG/iIglQJaS5iVz2cK5FY=",
 "js/slice-world.js": "sha256-kvnlGRx/IsLbPc9xlizH8I/dFEUEoY23Y5L3+FV8YG4=",
 "js/sound-ui.js": "sha256-c/GaM+tdLab3JhGvqkjDxVWcqXjinPzNrplpp6GNlRo=",
 "js/texts.js": "sha256-s39goIXUKdC3Bx7+LkMoFzwYh8h3DfK/z0Chl2Q7m9w=",
 "js/toys-view.js": "sha256-O/7lD5IoXJgVtN/gc5yplBqeAks3UgQ1lMX/RUr08Qw=",
 "js/toys.js": "sha256-SIDQirIs7ni+FThzvLmLzniuKvnEu10rbPSvbU4EbZY=",
 "js/tree.js": "sha256-hgV9XIoNqK8CFX2LKOQpAdimqAWUyrmTKTcGngnuy2A=",
 "js/valley-view.js": "sha256-QnPDdW5u70IiVbbNUroAnUgscq45cIDptaMg18LBpss=",
 "js/village-main.js": "sha256-07CEhUdpO5t1BiovEu7L3QcdzFqqjchnRPFj4Td1KIE=",
 "js/village-view.js": "sha256-6XLBgzb8vMzA2qoFwgCUj4PO0nljwHt18c2yNadFnLo=",
 "js/village-world.js": "sha256-H1oak6ohemeFKl+FkXnxwbBPWQp9rhkArxBnDbzLPPk=",
 "js/village.js": "sha256-AXhlJoK2YdT/zQVpcsDyEEgB7wvmkaQpVTmUFzhihHY=",
 "js/voice.js": "sha256-jOcgj98PW3GNT6wdp53jsciUpwddch5uIsBhE7SlgHI=",
 "js/water.js": "sha256-TPZrrHdDSvd1fg0caGqNQH7zk2Y9mb21thbc0d8DhaU=",
 "js/world.js": "sha256-542YDddigyVUirVI2p1OV3dxi2TtdfcQ/mcPk4cDbQY=",
 "manifest.webmanifest": "sha256-kBd4uBYjS8kNdDKRZXPGGYg8dif9IKwVhKMF1YVpt+Y=",
 "map.html": "sha256-xgllv9VSssowUq2mOiYZ/Mv9dZ0MUmHWEnuZLIOjTII=",
 "memories.html": "sha256-laPZFbORn7apjrZkWxOdH2tfzDqddLTN+8hN+gE3CrE=",
 "site.html": "sha256-XIjTuG0kUYjMQT+j03LfQuI9zH419nFS6hYiIXmPmYc=",
 "vendor/fonts/OFL.txt": "sha256-geY37DPrmTQ8+iAnoU4RW/cwmMAAHKnQfjbUZyhWBWE=",
 "vendor/fonts/fonts.css": "sha256-0I/oCffa7Ph5hjIEpMElm/1Fcd5ciqJqCTXxDZX50AM=",
 "vendor/fonts/nunito-500-700-cyrillic.woff2": "sha256-tjZR35d9CGUP8uWYo5eaSQ8RS1k1NgXgkd0/21MPUw4=",
 "vendor/fonts/nunito-500-700-latin.woff2": "sha256-IPybb8YY58PGjTrHUKKl37zrhSFnVFjSzqWAtWk+R5g=",
 "vendor/fonts/philosopher-400-cyrillic.woff2": "sha256-BKzfDDeQ1EUK0E22m8+zRMSH4NXOpihI7Gz6uvy3DYo=",
 "vendor/fonts/philosopher-400-latin.woff2": "sha256-qbT6imC0vvYDFN8kqDTPfKRCVc/FEFDqhFY+vqF8x5Y=",
 "vendor/fonts/philosopher-700-cyrillic.woff2": "sha256-/2QUeI9P7Yh2UAq1p1NukgAp7xCvjA5oLTu6yrWf//U=",
 "vendor/fonts/philosopher-700-latin.woff2": "sha256-+U+JxdbGBfjHgfTYstMQawNcpLXgKDHrwhiMBkP0pDw=",
 "vendor/three/LICENSE": "sha256-TECh72JFC4V8OyqvKUk2MEzVUtll+82dMtTFvPS6RFQ=",
 "vendor/three/addons/libs/meshopt_decoder.module.js": "sha256-AfSFJPS6xhQeq6B+lMw25+5W8xF5b6YRfBWYQpQbBGg=",
 "vendor/three/addons/loaders/GLTFLoader.js": "sha256-RROfrd1ar0jtLWIgPZduXL1wPbGlkt5AUn+fbPWKvUQ=",
 "vendor/three/addons/utils/BufferGeometryUtils.js": "sha256-wlt5MOVw6exWFzzTuGbsjS4QAWYw2zk377Q52vHO2/Y=",
 "vendor/three/three.module.min.js": "sha256-CP11RdE9LH+2WraRUwqALa/v1jhZZQGFTyZ9D7E8Oec="
};
/* files:end */
const CACHE = 'lumi-' + VERSION, at = (f) => new URL(f, self.registration.scope).href;
const FILES = Object.keys(INTEGRITY);
const request = (file) => new Request(at(file), { cache: 'reload', integrity: INTEGRITY[file] });
// Превʼю Vercel може дописати панель відгуків після HTML. У кеш потрапляє
// лише оригінал, якщо його повний SHA-256 збігається з маніфестом.
async function page(file) {
  const response = await fetch(at(file), { cache: 'reload' });
  if (!response.ok) throw new Error(file);
  const source = (await response.text()).replace(/<script async data-explicit-opt-in="true" data-deployment-id="[^"]+" src="https:\/\/vercel\.live\/_next-live\/feedback\/feedback\.js"><\/script>\s*$/, '');
  if (!await valid(file, new Response(source))) throw new Error(file);
  return [at(file), new Response(source, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })];
}

async function fill(cache, files) {
  const html = files.filter((f) => f.endsWith('.html'));
  const pages = await Promise.all(html.map(page));
  await cache.addAll(files.filter((f) => !f.endsWith('.html')).map(request));
  await Promise.all(pages.map(([url, response]) => cache.put(url, response)));
}

// До успішної установки попередня версія лишається активною.
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await fill(cache, FILES);
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('lumi-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const kept = async () => {
    const url = u.pathname.endsWith('/') ? at('index.html') : u.origin + u.pathname;
    const file = FILES.find((f) => at(f) === url);
    if (!file) return;
    const response = await (await caches.open(CACHE)).match(url);
    if (await valid(file, response?.clone())) return response;
  };
  e.respondWith(fetch(e.request).then(async (r) => (r.status >= 500 ? await kept() ?? r : r), async (err) => { const r = await kept(); if (r) return r; throw err; }));
});
async function valid(file, response) {
  if (response?.status !== 200) return false;
  try {
    const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest))) === INTEGRITY[file];
  } catch {
    return false;
  }
}

// Обмежуємо кількість одночасно відкритих відповідей. Запуск гри не чекає на цей обхід.
async function damaged(cache) {
  const gaps = [];
  for (let i = 0; i < FILES.length; i += 6) {
    await Promise.all(FILES.slice(i, i + 6).map(async (file) => {
      if (!await valid(file, await cache.match(at(file)))) gaps.push(file);
    }));
  }
  return gaps;
}

async function ensureComplete() {
  if (!FILES.includes('site.html') || !FILES.includes('js/main.js')) return false;
  const cache = await caches.open(CACHE);
  const gaps = await damaged(cache);
  if (!gaps.length) return true;
  // Довантажуємо втрачене та пошкоджене. Інший реліз або 404 залишає старі записи недоторканими.
  await fill(cache, gaps);
  return !(await damaged(cache)).length;
}

self.addEventListener('message', (e) => {
  if (e.data !== 'offline-ready' || !e.ports[0]) return;
  e.waitUntil(ensureComplete().catch(() => false).then((complete) => {
    e.ports[0].postMessage({ version: VERSION, complete });
  }));
});
