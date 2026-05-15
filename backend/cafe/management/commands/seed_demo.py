from django.core.management.base import BaseCommand
from django.db import transaction

from cafe.models import (
    Category,
    Deal,
    MenuItem,
    SiteSettings,
    Store,
)

# Illustrative images (replace with your food photography).
PIZZA_IMG = "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80"
PIZZA_IMG_2 = "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=800&q=80"
SIDE_IMG = "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&q=80"
PASTA_IMG = "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=800&q=80"
BURGER_IMG = "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&q=80"
DRINK_IMG = "https://images.unsplash.com/photo-1546171753-97d7676e4602?w=800&q=80"
DESSERT_IMG = "https://images.unsplash.com/photo-1606313564200-e75d5e304436?w=800&q=80"
DEAL_IMG = "https://images.unsplash.com/photo-1594179032484-9b3fb7c1c224?w=800&q=80"

# Google Business share (reviews / directions); also on SiteSettings.google_listing_url.
# Store pin: Miorha Cafe — Najafgarh (Google Maps).
STORE_LAT = "28.6084473"
STORE_LNG = "76.9769392"
STORE_ADDRESS = (
    "Todarmal colony, behind Billu Cake wala, Main Gopal Nagar, "
    "Prem Nagar, Najafgarh, New Delhi, Delhi 110043, India"
)


class Command(BaseCommand):
    help = (
        "Load Miorha Cafe catalog (illustrative menu — edit in admin to "
        "match your printed/QR menu exactly)."
    )

    @transaction.atomic
    def handle(self, *args, **options):
        Category.objects.all().update(is_active=False)
        MenuItem.objects.all().update(is_available=False)
        Deal.objects.all().update(is_active=False)
        Store.objects.all().update(is_active=False)

        SiteSettings.objects.update_or_create(
            pk=1,
            defaults={
                "site_name": "Miorha Cafe",
                "tagline": (
                    "Coffee, warm plates & pizza favourites — "
                    "order 7 days a week in Najafgarh."
                ),
                "support_email": "orders@miorhacafe.example",
                "support_phone": "+91 11 0000 0000",
                "hero_delivery_days": "Open 11 AM – midnight · Order 7 days a week",
                "disclaimer_images": (
                    "Disclaimer: Images are illustrative. Prices and availability "
                    "may change — confirm at checkout or in store."
                ),
                "google_listing_url": "https://share.google/ylNvCM8agwHEFgN02",
            },
        )

        Store.objects.update_or_create(
            name="Miorha Cafe — Najafgarh",
            defaults={
                "city": "New Delhi",
                "address": STORE_ADDRESS,
                "latitude": STORE_LAT,
                "longitude": STORE_LNG,
                "phone": "+91 11 0000 0000",
                "supports_delivery": True,
                "supports_dine_in": True,
                "is_active": True,
            },
        )

        categories = {}
        cat_defs = [
            ("veg-pizzas", "Veg pizzas", 1, PIZZA_IMG),
            ("nonveg-pizzas", "Non-veg pizzas", 2, PIZZA_IMG_2),
            ("chef-specials", "Chef's specials", 3, PIZZA_IMG),
            ("sides-starters", "Sides & starters", 4, SIDE_IMG),
            ("pasta", "Pasta & bakes", 5, PASTA_IMG),
            ("burgers-snacks", "Burgers & rolls", 6, BURGER_IMG),
            ("momos", "Momos", 7, SIDE_IMG),
            ("beverages", "Beverages & shakes", 8, DRINK_IMG),
            ("desserts", "Desserts", 9, DESSERT_IMG),
        ]
        for slug, name, sort_order, image in cat_defs:
            categories[slug], _ = Category.objects.update_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "sort_order": sort_order,
                    "image": image,
                    "is_active": True,
                },
            )

        v = categories["veg-pizzas"]
        nv = categories["nonveg-pizzas"]
        ch = categories["chef-specials"]
        sd = categories["sides-starters"]
        pa = categories["pasta"]
        bu = categories["burgers-snacks"]
        mo = categories["momos"]
        be = categories["beverages"]
        de = categories["desserts"]

        img_map = {
            v: PIZZA_IMG,
            nv: PIZZA_IMG_2,
            ch: PIZZA_IMG,
            sd: SIDE_IMG,
            pa: PASTA_IMG,
            bu: BURGER_IMG,
            mo: SIDE_IMG,
            be: DRINK_IMG,
            de: DESSERT_IMG,
        }

        # (category, slug, name, description, price_paise, is_vegetarian)
        rows = [
            (v, "margherita-classic", "Margherita classic", "Tomato base, mozzarella, basil, olive oil.", 17900, True),
            (v, "farm-fresh", "Farm fresh", "Onion, capsicum, sweet corn, olives, cheese.", 19900, True),
            (v, "corn-cheese", "Corn & cheese", "Sweet corn with extra mozzarella.", 18900, True),
            (v, "paneer-tikka-supreme", "Paneer tikka supreme", "Tandoori paneer, peppers, onion, spiced sauce.", 25900, True),
            (v, "tandoori-paneer", "Tandoori paneer", "Smoky paneer, mint drizzle, red onion.", 26900, True),
            (v, "veg-overload", "Veg overload", "Seven veggies, double cheese, herbs.", 28900, True),
            (v, "four-cheese", "Four cheese melt", "Mozzarella, cheddar, parmesan-style, processed cheese.", 29900, True),
            (v, "mexican-wave", "Mexican wave", "Jalapeño, capsicum, salsa drizzle, nacho crunch.", 24900, True),
            (v, "pesto-garden", "Pesto garden", "Basil pesto, cherry tomato, olives, arugula finish.", 27900, True),
            (v, "makhani-paneer", "Makhani paneerzza", "Butter makhani sauce, paneer, kasuri methi.", 28900, True),
            (v, "thin-margherita", "Thin crust margherita", "Crisp base, light cheese, extra basil.", 19900, True),
            (nv, "chicken-tikka", "Chicken tikka", "Charred tikka pieces, pepper, onion.", 27900, False),
            (nv, "bbq-chicken", "BBQ chicken", "Smoky BBQ base, chicken chunks, caramelised onion.", 28900, False),
            (nv, "pepper-chicken", "Pepper chicken feast", "Chicken sausage bits, peppers, chilli flakes.", 29900, False),
            (nv, "peri-peri-chicken", "Peri peri chicken", "Peri sauce, grilled chicken strips, cheese.", 29900, False),
            (nv, "meat-feast", "Meat feast", "Chicken salami-style, chicken keema-style crumble, cheese.", 32900, False),
            (nv, "hot-chicken-pepper", "Hot chicken & pepper", "Fiery sauce, chicken tikka, bell pepper.", 28900, False),
            (ch, "miorha-special-chicken", "Miorha special (non-veg)", "House blend: tikka, BBQ notes, secret spice mix.", 34900, False),
            (ch, "ultimate-veg-overload", "Ultimate veg overload", "Paneer + veggies + extra cheese + herbs.", 31900, True),
            (ch, "double-cheese-chicken", "Double cheese chicken", "Loaded mozzarella, grilled chicken, oregano.", 33900, False),
            (sd, "garlic-bread", "Classic garlic bread", "Butter, garlic, parsley — baked fresh.", 9900, True),
            (sd, "cheesy-garlic-bread", "Cheesy garlic bread", "Mozzarella topped garlic bread.", 13900, True),
            (sd, "stuffed-garlic-bread", "Stuffed garlic sticks", "Cheese & herbs — dip included.", 15900, True),
            (sd, "potato-wedges", "Potato wedges", "Seasoned wedges — tangy or peri dust.", 12900, True),
            (sd, "french-fries", "French fries", "Golden fries, sprinkle seasoning.", 8900, True),
            (sd, "cheese-corn-nuggets", "Cheese corn nuggets", "Crisp bites with sweet corn — 6 pcs.", 11900, True),
            (sd, "onion-rings", "Onion rings", "Crispy rings with dip.", 11900, True),
            (sd, "chicken-nuggets", "Chicken nuggets", "Fried boneless nuggets — 6 pcs.", 14900, False),
            (sd, "chicken-wings", "Chicken wings", "Wings with dip — 6 pcs.", 18900, False),
            (pa, "penne-arrabbiata", "Penne arrabbiata", "Spicy tomato, garlic, chilli, basil.", 17900, True),
            (pa, "penne-alfredo", "Penne Alfredo", "Cream, garlic, parmesan-style sauce.", 19900, True),
            (pa, "pink-sauce-pasta", "Pink sauce pasta", "Tomato-cream blend, herbs.", 20900, True),
            (pa, "chicken-penne-alfredo", "Chicken penne Alfredo", "Grilled chicken strips in white sauce.", 22900, False),
            (pa, "baked-meatball-pasta", "Baked meatball pasta (chicken)", "Penne, meatballs, cheese bake.", 23900, False),
            (bu, "veg-crunch-burger", "Veg crunch burger", "Crispy patty, lettuce, house sauce.", 12900, True),
            (bu, "aloo-tikki-burger", "Aloo tikki burger", "Indian-style patty, chutney, onion.", 9900, True),
            (bu, "chicken-zinger-style", "Crispy chicken burger", "Spicy fried chicken fillet, mayo.", 16900, False),
            (bu, "paneer-wrap", "Paneer tikka wrap", "Wrap with mint chutney.", 14900, True),
            (bu, "chicken-wrap", "Chicken tikka wrap", "Smoky chicken, veg, saucy wrap.", 15900, False),
            (mo, "veg-steam-momos", "Veg momos (8 pcs)", "Steamed — cabbage, carrot, spices.", 13900, True),
            (mo, "veg-fried-momos", "Veg fried momos (8 pcs)", "Crisp fried with chilli dip.", 14900, True),
            (mo, "chicken-steam-momos", "Chicken momos (8 pcs)", "Steamed minced chicken filling.", 15900, False),
            (mo, "chicken-fried-momos", "Chicken fried momos (8 pcs)", "Crisp fried with hot garlic dip.", 16900, False),
            (be, "cold-coffee", "Cold coffee", "Chilled coffee with ice cream scoop.", 12900, True),
            (be, "cold-drink-can", "Soft drink (300 ml)", "Chilled canned drink.", 6900, True),
            (be, "masala-lemonade", "Masala lemonade", "Fresh lemon, roasted cumin, mint.", 7900, True),
            (be, "oreo-shake", "Oreo shake", "Blended cookies & cream.", 14900, True),
            (be, "mango-shake", "Mango shake", "Seasonal mango pulp & milk.", 13900, True),
            (be, "mint-mojito-mocktail", "Mint mojito (mocktail)", "Mint, lime, soda — virgin.", 8900, True),
            (be, "lassi-sweet", "Sweet lassi", "Chilled sweet yoghurt drink.", 9900, True),
            (de, "choco-lava", "Choco lava cake", "Warm cake with molten centre.", 9900, True),
            (de, "brownie-ice-cream", "Brownie with ice cream", "Fudgy brownie + vanilla scoop.", 14900, True),
            (de, "gulab-jamun", "Gulab jamun (2 pcs)", "Warm, rose syrup.", 7900, True),
            (de, "ice-cream-scoop", "Ice cream scoop", "Single scoop — ask flavour of the day.", 6900, True),
        ]

        slug_to_item = {}
        for cat, slug, name, desc, price_paise, is_veg in rows:
            item, _ = MenuItem.objects.update_or_create(
                category=cat,
                slug=slug,
                defaults={
                    "name": name,
                    "description": desc,
                    "price_paise": price_paise,
                    "image": img_map[cat],
                    "is_available": True,
                    "is_vegetarian": is_veg,
                    "calories": None,
                },
            )
            slug_to_item[slug] = item

        deal_family, _ = Deal.objects.update_or_create(
            slug="family-feast",
            defaults={
                "title": "Family feast",
                "description": "Large veg overload + cheesy garlic bread + drink.",
                "headline_price_paise": 49900,
                "strikethrough_price_paise": 56900,
                "image": DEAL_IMG,
                "sort_order": 1,
                "is_active": True,
            },
        )
        deal_family.items.set(
            [
                slug_to_item["veg-overload"],
                slug_to_item["cheesy-garlic-bread"],
                slug_to_item["cold-drink-can"],
            ]
        )

        deal_duo, _ = Deal.objects.update_or_create(
            slug="duo-pizza",
            defaults={
                "title": "Duo pizza night",
                "description": "Two veg classics — Margherita + Farm fresh.",
                "headline_price_paise": 36900,
                "strikethrough_price_paise": 42800,
                "image": DEAL_IMG,
                "sort_order": 2,
                "is_active": True,
            },
        )
        deal_duo.items.set(
            [slug_to_item["margherita-classic"], slug_to_item["farm-fresh"]]
        )

        deal_student, _ = Deal.objects.update_or_create(
            slug="snack-combo",
            defaults={
                "title": "Snack & sip",
                "description": "Burger + fries + cold coffee.",
                "headline_price_paise": 24900,
                "strikethrough_price_paise": 28900,
                "image": DEAL_IMG,
                "sort_order": 3,
                "is_active": True,
            },
        )
        deal_student.items.set(
            [
                slug_to_item["veg-crunch-burger"],
                slug_to_item["french-fries"],
                slug_to_item["cold-coffee"],
            ]
        )

        self.stdout.write(
            self.style.SUCCESS(
                "Loaded Miorha Cafe menu seed. "
                "Sync item names/prices with your real menu in /admin/."
            )
        )
