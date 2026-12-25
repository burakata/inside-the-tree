// What the two players do, whatever they hold. Here the keyboard and the controllers become the same few things, and nothing else asks for keys.
import { ARROWS, LETTERS, listen, type Keys } from './keys.ts';
import { letGo, newPads, stepPads, type Does, type Pad, type Tilt } from './rules/pads.ts';

export type Hand = {
  walk: Tilt; // the star, or where the robin flies
  jump: boolean; // just pressed
  floats: boolean; // jump is held
  act: boolean; // the one button for everything else has just been pressed
  pad: boolean; // a controller was used last, and not the keyboard
};
export type Doing = {
  star: Hand; robin: Hand; // the robin's does nothing with one player
  look: Tilt; map: boolean; // turn the view, and open or close the map
  pads: boolean; // a controller is used just now
};
export type Hands = { keys: Keys; read(): Doing; letGo(): void }; // read: once in every frame. letGo: as if everything had been let go

export function createHands(target: Window, players: 1 | 2): Hands {
  const keys = listen(target), pads = newPads(), two = players === 2, last = [false, false];
  const drop = () => {
    keys.letGo();
    letGo(pads);
  };
  target.addEventListener('blur', drop);
  target.document.addEventListener('visibilitychange', drop);

  // The longer way counts, so that whoever has put the controller down can go on with the keys, and the other way round.
  function hand(who: 0 | 1, walk: Tilt, jump: boolean, floats: boolean, act: boolean, pad: Does, padActs: boolean): Hand {
    if (walk.x || walk.y || jump || floats || act || !pad.there) last[who] = false;
    else if (pad.used) last[who] = true;
    const far = ({ x, y }: Tilt) => Math.hypot(x, y);
    return { walk: far(pad.walk) > far(walk) ? pad.walk : walk, jump: jump || (!who && pad.low), floats: floats || (!who && pad.holds), act: act || padActs, pad: last[who]! };
  }

  return {
    keys,
    letGo: drop,
    read() {
      // A browser may go on showing what is pressed while somebody writes in another window.
      const shown = (target.navigator.getGamepads?.() ?? []).filter((pad): pad is Gamepad => pad?.mapping === 'standard'); // not every browser has it
      const [first, second] = stepPads(pads, shown satisfies Pad[], players, target.document.hasFocus());
      const enter = keys.pressed('Enter'), e = keys.pressed('KeyE');
      return {
        star: hand(0, keys.direction(two ? [LETTERS] : undefined), keys.pressed('Space'), keys.held.has('Space'), e || (enter && !two), first, first.round),
        robin: hand(1, two ? keys.direction([ARROWS]) : { x: 0, y: 0 }, false, false, enter && two, second, second.low || second.round), // whichever of the four: nobody has to know the right one
        look: first.look,
        map: keys.pressed('KeyM') || first.menu || second.menu,
        pads: first.used || second.used,
      };
    },
  };
}
