// One accessible, original challenge each day. Dates are authoritative in IST.
export const ADVENTURES=[
 ['🎨','The colour heist',12,'Pick one colour. Find five objects in that colour, then make your own tiny colour-board.','A photo of your colour-board'],
 ['🎵','Soundtrack to today',15,'Create a three-track soundtrack for your day. Write a mini title for each moment.','Your handwritten track list (no private messages)'],
 ['☕','Main character café',15,'Turn a drink or snack you already have into a five-star break. Set the scene, then enjoy it without scrolling.','Your little café setup'],
 ['🧩','The brain break',15,'Find a puzzle or invent a riddle. Spend 15 minutes solving it, or share it with a willing friend.','Your completed puzzle or sketch'],
 ['🪴','Tiny room glow-up',15,'Choose one small corner of your space. Tidy and style it with things you already own.','A photo of the finished corner'],
 ['💌','Good energy drop',10,'Write a genuine thank-you to someone, or make a note for your future self. No need to send it.','A folded note or blank envelope, not the message'],
 ['📸','Movie poster moment',15,'Arrange a few everyday objects like they belong on a movie poster. Give the fictional movie a title.','Your original object arrangement'],
 ['🌈','A pocket of calm',10,'Take ten minutes away from your usual screen. Notice five colours, sounds or textures, indoors or outside.','A simple drawing of what you noticed'],
 ['✍️','The future receipt',12,'Make a realistic mini plan for something you want this month. Write the smallest possible first step, then do it.','A photo of a non-sensitive sketch or checklist'],
 ['🍳','Kitchen remix',20,'Make or creatively plate a snack or meal from what you have. No new ingredients needed.','Your finished plate'],
 ['🗺️','Secret spot',15,'Rediscover a familiar corner at home or on a safe, accessible route. Give it an imaginative name.','A close-up of an object, without location clues'],
 ['📖','One more page',20,'Read or listen to something interesting and turn one idea into a short doodle or three keywords.','Your own doodle or keywords'],
 ['🧠','Skill unlocked',20,'Pick a free skill you can practise right now: drawing, a language, folding paper or something similar. Try it twice.','Your practice result'],
 ['🎭','Alter ego',12,'Invent an original character from an everyday object. Give it a name and a superpower.','Your sketch or object'],
 ['🧹','The mini reset',15,'Finish one small task you have been putting off. Choose something manageable today, even if it is only one drawer.','Your finished task, without personal information'],
 ['🤝','Friendship time capsule',15,'Think of a happy moment with a friend. Make a tiny symbolic drawing of it. Share the memory if you both want to.','A drawing, not someone else’s photo'],
 ['🪩','Dance floor for one',10,'Move, stretch or tap along to a favourite song in a way that feels comfortable. Or make a rhythm pattern with your hands.','Your written rhythm or a photo of your setup'],
 ['🎁','The no-spend gift',20,'Make a small piece of art, bookmark or note using what you already have. Keep it or give it to someone who wants it.','Your creation'],
 ['📰','Breaking good news',10,'Write an imaginary newspaper headline about something good you did this week. Add a doodle.','Your handmade headline'],
 ['🛠️','Fix one thing',20,'Make one tiny improvement to a safe item or digital project. Avoid tools or repairs you are not trained to use.','A photo or screenshot of the non-sensitive result'],
 ['☀️','Golden ten',10,'Take a comfortable ten-minute break near a window, on a balcony or indoors. Draw something you saw or imagined.','Your sketch'],
 ['🎲','Random creation',15,'Choose three everyday objects. Use them as inspiration for a short fictional story or playful drawing.','Your story title or drawing'],
 ['🖼️','The little gallery',15,'Create a tiny gallery of three items that represent your day. No purchases or faces needed.','A photo of the arrangement'],
 ['🥇','Personal best',20,'Choose a safe skill you enjoy. Practise for twenty minutes at your own pace, without comparing yourself to anybody.','Your practice setup or result'],
 ['💡','The idea lab',15,'Imagine a small invention that would make an ordinary day easier. Sketch how it would work.','Your invention sketch'],
 ['🌿','Care side quest',12,'Do one small caring act for yourself, your space, a plant or someone who welcomes help.','A photo of the object or completed action'],
 ['🎬','Scene of the day',15,'Recreate the mood of your day using light, colours and three everyday objects. No filming people required.','Your original still life'],
 ['🚀','Next chapter',15,'Choose one small real step toward something you are excited about. Spend 15 minutes on it, then make a mini symbol of your progress.','Your progress symbol']
].map(([icon,title,mins,description,proof])=>({icon,title,mins,description,proof}));
export const ADVENTURE_MOODS=[['proud','✨ Proud'],['cozy','🌿 Cozy'],['fun','😄 Had fun'],['surprise','🌀 Plot twist'],['lowkey','🌙 Low-key']];
export const ADVENTURE_REACTIONS=['💜','👏','🔥','🙌','✨'];
export const adventureDate=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
export function shiftAdventureDay(day,delta){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10)}
export function adventureWeek(day){const d=new Date(day+'T00:00:00Z');return shiftAdventureDay(day,-((d.getUTCDay()+6)%7))}
export function adventureFor(day){const n=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);return ADVENTURES[((n%ADVENTURES.length)+ADVENTURES.length)%ADVENTURES.length]}
export function memoryLevel(total,people){return people>=2&&total>=10?'🌆 City crew':people>=2&&total>=5?'🌃 Neon crew':people>=2&&total>=2?'💌 First postcard':total?'✨ First memory':'🌱 A fresh page'}
