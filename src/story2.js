// Second-term story content (turns 16-30). Loaded into the shared STORY table.
import { register } from './registry.js';
import { loadStory } from './engine.js';
import T2 from './story_term2.txt';
loadStory(T2);
export default register({ id: 'story2' });
