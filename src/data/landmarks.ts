// Famous places in big Indian cities and the foods they are known for. Written by hand, bundled with the app,
// so the map works with no map service. Coordinates are approximate and only used to place pins and find the nearest one.
export type LandmarkFood = { name: string; food: string }; // food = a Snap & Eat food id, so we can show similar dishes on campus
export type Landmark = { id: string; city: string; name: string; lat: number; lng: number; blurb: string; foods: LandmarkFood[] };

export const CITIES = ['Kolkata', 'Delhi', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Chennai'] as const;

export const LANDMARKS: Landmark[] = [
  { id: 'kol-victoria', city: 'Kolkata', name: 'Victoria Memorial', lat: 22.5448, lng: 88.3426, blurb: 'Maidan picnics and street snacks', foods: [{ name: 'Jhalmuri', food: 'chaat' }, { name: 'Egg roll', food: 'rolls' }, { name: 'Phuchka', food: 'chaat' }] },
  { id: 'kol-howrah', city: 'Kolkata', name: 'Howrah Bridge', lat: 22.5851, lng: 88.3468, blurb: 'Early-morning breakfast by the river', foods: [{ name: 'Kachori and aloo sabzi', food: 'chaat' }, { name: 'Cha in a kulhad', food: 'coffee-chai' }, { name: 'Jalebi', food: 'cake-dessert' }] },
  { id: 'kol-park', city: 'Kolkata', name: 'Park Street', lat: 22.5535, lng: 88.3520, blurb: 'Restaurants, bakeries and late nights', foods: [{ name: 'Continental grills', food: 'soup-steak' }, { name: 'Chilli chicken and noodles', food: 'noodles' }, { name: 'Cakes and pastries', food: 'cake-dessert' }] },
  { id: 'kol-college', city: 'Kolkata', name: 'College Street', lat: 22.5745, lng: 88.3639, blurb: 'Old coffee-house addas', foods: [{ name: 'Filter coffee', food: 'coffee-chai' }, { name: 'Chicken sandwich', food: 'sandwich' }, { name: 'Fish fry', food: 'egg-mutton' }] },
  { id: 'kol-newmarket', city: 'Kolkata', name: 'New Market', lat: 22.5603, lng: 88.3515, blurb: 'Shopping with Mughlai bites', foods: [{ name: 'Kolkata biryani', food: 'biryani' }, { name: 'Mughlai paratha', food: 'egg-mutton' }, { name: 'Kathi roll', food: 'rolls' }] },
  { id: 'kol-kalighat', city: 'Kolkata', name: 'Kalighat', lat: 22.5201, lng: 88.3424, blurb: 'Temple-side sweet shops', foods: [{ name: 'Mishti doi', food: 'cake-dessert' }, { name: 'Rosogolla', food: 'cake-dessert' }, { name: 'Sandesh', food: 'cake-dessert' }] },

  { id: 'del-indiagate', city: 'Delhi', name: 'India Gate', lat: 28.6129, lng: 77.2295, blurb: 'Evening walks and ice-cream carts', foods: [{ name: 'Kulfi and ice cream', food: 'cake-dessert' }, { name: 'Golgappe', food: 'chaat' }, { name: 'Bhutta', food: 'fries-snacks' }] },
  { id: 'del-chandni', city: 'Delhi', name: 'Chandni Chowk', lat: 28.6506, lng: 77.2303, blurb: 'Old Delhi lanes of famous food', foods: [{ name: 'Stuffed parathas', food: 'thali' }, { name: 'Jalebi', food: 'cake-dessert' }, { name: 'Chole bhature', food: 'chaat' }] },
  { id: 'del-cp', city: 'Delhi', name: 'Connaught Place', lat: 28.6315, lng: 77.2167, blurb: 'Cafes and classic restaurants', foods: [{ name: 'Chole bhature', food: 'chaat' }, { name: 'Pizza and pasta', food: 'pizza' }, { name: 'Momos', food: 'momos' }] },
  { id: 'del-hauzkhas', city: 'Delhi', name: 'Hauz Khas Village', lat: 28.5535, lng: 77.1943, blurb: 'Student cafe scene by the lake', foods: [{ name: 'Pasta', food: 'pasta' }, { name: 'Momos', food: 'momos' }, { name: 'Cold coffee', food: 'coffee-chai' }] },
  { id: 'del-jama', city: 'Delhi', name: 'Jama Masjid', lat: 28.6507, lng: 77.2334, blurb: 'Kebabs and Mughlai at dusk', foods: [{ name: 'Seekh kebab', food: 'tikka-kebab' }, { name: 'Mutton korma', food: 'egg-mutton' }, { name: 'Biryani', food: 'biryani' }] },

  { id: 'mum-gateway', city: 'Mumbai', name: 'Gateway of India', lat: 18.9220, lng: 72.8347, blurb: 'Harbour views and Irani cafes', foods: [{ name: 'Bun maska and chai', food: 'coffee-chai' }, { name: 'Vada pav', food: 'chaat' }, { name: 'Kebab rolls', food: 'rolls' }] },
  { id: 'mum-marine', city: 'Mumbai', name: 'Marine Drive', lat: 18.9432, lng: 72.8236, blurb: 'Sunset by the Queen\'s Necklace', foods: [{ name: 'Roasted corn', food: 'fries-snacks' }, { name: 'Bhel puri', food: 'chaat' }, { name: 'Cutting chai', food: 'coffee-chai' }] },
  { id: 'mum-juhu', city: 'Mumbai', name: 'Juhu Beach', lat: 19.0988, lng: 72.8267, blurb: 'The classic beach food stalls', foods: [{ name: 'Pav bhaji', food: 'chaat' }, { name: 'Pani puri', food: 'chaat' }, { name: 'Kulfi falooda', food: 'cake-dessert' }] },
  { id: 'mum-colaba', city: 'Mumbai', name: 'Colaba Causeway', lat: 18.9186, lng: 72.8313, blurb: 'Street shopping and cafes', foods: [{ name: 'Keema pav', food: 'egg-mutton' }, { name: 'Sandwiches', food: 'sandwich' }, { name: 'Iced coffee', food: 'coffee-chai' }] },
  { id: 'mum-bandra', city: 'Mumbai', name: 'Bandra Bandstand', lat: 19.0455, lng: 72.8197, blurb: 'Sea breeze and quick bites', foods: [{ name: 'Street sandwich', food: 'sandwich' }, { name: 'Ice cream', food: 'cake-dessert' }, { name: 'Vada pav', food: 'chaat' }] },

  { id: 'blr-lalbagh', city: 'Bengaluru', name: 'Lalbagh', lat: 12.9507, lng: 77.5848, blurb: 'Old tiffin-room breakfasts nearby', foods: [{ name: 'Masala dosa', food: 'dosa' }, { name: 'Idli vada', food: 'idli-vada' }, { name: 'Filter coffee', food: 'coffee-chai' }] },
  { id: 'blr-cubbon', city: 'Bengaluru', name: 'Cubbon Park', lat: 12.9763, lng: 77.5929, blurb: 'Morning walks and coffee', foods: [{ name: 'Filter coffee', food: 'coffee-chai' }, { name: 'Sandwich', food: 'sandwich' }, { name: 'Dosa', food: 'dosa' }] },
  { id: 'blr-mgroad', city: 'Bengaluru', name: 'MG Road', lat: 12.9756, lng: 77.6068, blurb: 'Pubs, pizza and late dinners', foods: [{ name: 'Pizza', food: 'pizza' }, { name: 'Burgers', food: 'burger' }, { name: 'Biryani', food: 'biryani' }] },
  { id: 'blr-vvpuram', city: 'Bengaluru', name: 'VV Puram Food Street', lat: 12.9477, lng: 77.5740, blurb: 'A whole street of evening snacks', foods: [{ name: 'Dosa', food: 'dosa' }, { name: 'Chaat', food: 'chaat' }, { name: 'Sweets', food: 'cake-dessert' }] },
  { id: 'blr-indiranagar', city: 'Bengaluru', name: 'Indiranagar', lat: 12.9784, lng: 77.6408, blurb: 'Cafes and weekend brunches', foods: [{ name: 'Momos', food: 'momos' }, { name: 'Pasta', food: 'pasta' }, { name: 'Cold coffee', food: 'coffee-chai' }] },

  { id: 'hyd-charminar', city: 'Hyderabad', name: 'Charminar', lat: 17.3616, lng: 78.4747, blurb: 'Biryani, haleem and Irani chai', foods: [{ name: 'Hyderabadi biryani', food: 'biryani' }, { name: 'Irani chai', food: 'coffee-chai' }, { name: 'Kebabs', food: 'tikka-kebab' }] },
  { id: 'hyd-hussain', city: 'Hyderabad', name: 'Hussain Sagar', lat: 17.4239, lng: 78.4738, blurb: 'Lakeside evening snacks', foods: [{ name: 'Roasted corn', food: 'fries-snacks' }, { name: 'Ice cream', food: 'cake-dessert' }, { name: 'Irani chai', food: 'coffee-chai' }] },
  { id: 'hyd-golconda', city: 'Hyderabad', name: 'Golconda Fort', lat: 17.3833, lng: 78.4011, blurb: 'Fort visits ending in a big meal', foods: [{ name: 'Biryani', food: 'biryani' }, { name: 'Mutton curry', food: 'egg-mutton' }, { name: 'Double ka meetha', food: 'cake-dessert' }] },
  { id: 'hyd-banjara', city: 'Hyderabad', name: 'Banjara Hills', lat: 17.4156, lng: 78.4347, blurb: 'Cafes and dessert spots', foods: [{ name: 'Pizza', food: 'pizza' }, { name: 'Cakes', food: 'cake-dessert' }, { name: 'Coffee', food: 'coffee-chai' }] },

  { id: 'che-marina', city: 'Chennai', name: 'Marina Beach', lat: 13.0500, lng: 80.2824, blurb: 'Evening beach snacks', foods: [{ name: 'Sundal', food: 'chaat' }, { name: 'Bajji', food: 'fries-snacks' }, { name: 'Ice cream', food: 'cake-dessert' }] },
  { id: 'che-mylapore', city: 'Chennai', name: 'Kapaleeshwarar Temple, Mylapore', lat: 13.0343, lng: 80.2698, blurb: 'Traditional tiffin and filter coffee', foods: [{ name: 'Filter coffee', food: 'coffee-chai' }, { name: 'Idli and dosa', food: 'idli-vada' }, { name: 'Pongal', food: 'idli-vada' }] },
  { id: 'che-tnagar', city: 'Chennai', name: 'T. Nagar', lat: 13.0418, lng: 80.2341, blurb: 'Shopping streets and snack stops', foods: [{ name: 'Dosa', food: 'dosa' }, { name: 'Fresh juice', food: 'shake-juice' }, { name: 'Sandwich', food: 'sandwich' }] },
  { id: 'che-elliots', city: 'Chennai', name: "Elliot's Beach", lat: 13.0003, lng: 80.2707, blurb: 'Quiet beach with cafe bites', foods: [{ name: 'Bajji', food: 'fries-snacks' }, { name: 'Sundal', food: 'chaat' }, { name: 'Cold coffee', food: 'coffee-chai' }] },
];
