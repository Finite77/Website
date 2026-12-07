import { Pool, PoolClient } from 'jsr:@db/postgres@^0'
import { withSupabase } from 'npm:@supabase/server@^1'
const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://timicity.co.uk',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};



// Pain and suffering in a nutshell (paypal token):
async function getAccessToken() {
  const clientId = Deno.env.get('CLIENT_ID');
  const clientSecret = Deno.env.get('SECRET_KEY');

  if (!clientId || !clientSecret) {
    throw new Error('Missing PayPal credentials');
  }
  const credentials = btoa(`${clientId}:${clientSecret}`);
  const response = await fetch(
    'https://api-m.sandbox.paypal.com/v1/oauth2/token',
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    }
  );

  if (!response.ok) {
    throw new Error(`PayPal authentication failed: ${await response.text()}`);
  }

  const data = await response.json();

  return data.access_token;
}
// Returns json products object to send to paypal.... bro i resorted to js is crazy


async function getProducts(userId: string) {
  const pool = new Pool(Deno.env.get('SUPABASE_DB_URL'), 1);
  let connection: PoolClient | undefined;

  try {
    connection = await pool.connect();
    const details = [userId, 'PENDING', 'GBP'];
    const productInOrderTable = await connection.queryObject(
      `INSERT INTO "Orders" ("user_id", "status", "currency") VALUES ($1, $2, $3) RETURNING id`,
      details,
    );
    const orderId = productInOrderTable.rows[0].id;
    const shipping = 254.99;
    const arrayOfProductsToSendToPaypal = [];
    let total = 0;

    const itemsInBasket = await connection.queryObject(
      `SELECT * FROM "User Basket" WHERE user_id = $1`,
      [userId],
    );
    const items = itemsInBasket.rows;

    if (items.length === 0) {
      throw new Error('Basket is empty');
    }

    for (const item of items) {
      const productDetails = await connection.queryObject(
        `SELECT * FROM "Products" WHERE id = $1`,
        [item.product_id],
      );
      const product = productDetails.rows[0];

      if (!product) {
        throw new Error('Product not found');
      }

      await connection.queryObject(
        'INSERT INTO "Order Snapshot" (order_id, product_name, product_price, product_quantity, line_total, basket_item_id) VALUES ($1, $2, $3, $4, $5, $6)',
        [
          orderId,
          product.product_name,
          product.product_price,
          item.product_quantity,
          Number(product.product_price) * Number(item.product_quantity),
          product.id,
        ],
      );
      total += Number(product.product_price) * Number(item.product_quantity);
      arrayOfProductsToSendToPaypal.push({
        name: product.product_name,
        unit_amount: {
          currency_code: 'GBP',
          value: Number(product.product_price).toFixed(2),
        },
        quantity: String(item.product_quantity),
        category: 'PHYSICAL_GOODS',
        image_url: product.product_image1_path,
      });
    }

    await connection.queryObject(
      `UPDATE "Orders" SET "order_total" = $1 WHERE "id" = $2`,
      [(total + shipping).toFixed(2), orderId],
    );

    return {
      intent: 'CAPTURE',
      purchase_units: [
        {
          invoice_id: String(orderId),
          amount: {
            currency_code: 'GBP',
            value: (total + shipping).toFixed(2),
            breakdown: {
              item_total: {
                currency_code: 'GBP',
                value: total.toFixed(2),
              },
              shipping: {
                currency_code: 'GBP',
                value: shipping.toFixed(2),
              },
            },
          },
          items: arrayOfProductsToSendToPaypal,
        },
      ],
    };
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    connection?.release();
    await pool.end();
  }
}


async function getProduct(id: number, userId?: string) {
  const pool = new Pool(Deno.env.get('SUPABASE_DB_URL'), 1);
  let connection: PoolClient | undefined;

  try {
    connection = await pool.connect();
    const details = [userId ?? null, 'PENDING', 'GBP'];
    const productInOrderTable = await connection.queryObject(
      `INSERT INTO "Orders" ("user_id", "status", "currency") VALUES ($1, $2, $3) RETURNING id`,
      details,
    );
    const orderId = productInOrderTable.rows[0].id;
    const shipping = 254.99;
    let total = 0;
    const arrayOfProductsToSendToPaypalv2 = [];

    const productDetails = await connection.queryObject(
      `SELECT * FROM "Products" WHERE id = $1`,
      [id],
    );
    const product = productDetails.rows[0];

    if (!product) {
      throw new Error('Product not found');
    }

    await connection.queryObject(
      'INSERT INTO "Order Snapshot" (order_id, product_name, product_price, product_quantity, line_total, basket_item_id) VALUES ($1, $2, $3, $4, $5, $6)',
      [
        orderId,
        product.product_name,
        product.product_price,
        1,
        Number(product.product_price),
        product.id,
      ],
    );
    total += Number(product.product_price);
    arrayOfProductsToSendToPaypalv2.push({
      name: product.product_name,
      unit_amount: {
        currency_code: 'GBP',
        value: Number(product.product_price).toFixed(2),
      },
      quantity: String(1),
      category: 'PHYSICAL_GOODS',
      image_url: product.product_image1_path,
    });

    await connection.queryObject(
      `UPDATE "Orders" SET "order_total" = $1 WHERE "id" = $2`,
      [(total + shipping).toFixed(2), orderId],
    );

    return {
      intent: 'CAPTURE',
      purchase_units: [
        {
          invoice_id: String(orderId),
          amount: {
            currency_code: 'GBP',
            value: (total + shipping).toFixed(2),
            breakdown: {
              item_total: {
                currency_code: 'GBP',
                value: total.toFixed(2),
              },
              shipping: {
                currency_code: 'GBP',
                value: shipping.toFixed(2),
              },
            },
          },
          items: arrayOfProductsToSendToPaypalv2,
        },
      ],
    };
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    connection?.release();
    await pool.end();
  }
}

// param1 is userid when string or product id when number
// Idk why i did it like this but if params 1 and 2 are uses the first is the product and the second is the user, otherwise the first is the user. 
//  This accomodates for the basket and not basket checkouts.
// If the product id is first, it is a single order, otherwise it is a basket order and uses the user basket. 
// Again, i dont know why i did it like this.

async function sendOrderOff(param1: string | number, param2?: string) {
  const accesstoken = await getAccessToken();
  if (typeof param1 === 'string') {
    const response = await fetch(
      'https://api-m.sandbox.paypal.com/v2/checkout/orders',
      {
        method: 'POST',
        headers: {
          'Content-type': 'application/json',
          'Authorization': `Bearer ${accesstoken}`,
        },
        body: JSON.stringify(await getProducts(param1)),
      },
    );

    const result = await response.json();
    if (!response.ok) {
      throw new Error(JSON.stringify(result));
    }

    return result;
  } else if (typeof param1 === 'number') {
    const response = await fetch(
      'https://api-m.sandbox.paypal.com/v2/checkout/orders',
      {
        method: 'POST',
        headers: {
          'Content-type': 'application/json',
          'Authorization': `Bearer ${accesstoken}`,
        },
        body: JSON.stringify(await getProduct(param1, param2)),
      },
    );

    const result = await response.json();
    if (!response.ok) {
      throw new Error(JSON.stringify(result));
    }
    return result;
  }
}
// run once a request happens
export default {
// handles preflight and then the main request
  fetch: withSupabase({ auth: ['user', 'none'] }, async (req, ctx) => {
    try {
      if (req.method === 'OPTIONS') {
        return Response.json(
          { ok: true },
          {
            headers: corsHeaders,
          },
        );
      }
    } catch (error: any) {
      throw error;
    }
    if (req.method !== 'POST') {
      try {
        return Response.json(
          { error: 'error: Method not allowed' },
          { status: 405, headers: corsHeaders },
        );
      } finally {
        throw new Error('Method not allowed');
      }
    }

    let userId;
    try {
      userId = ctx.userClaims?.id ?? null;
    } catch (error: any) {
      throw error;
    }

    const body = await req.json();
    // Logic to process who the query is sent by
    try {
      if (userId) {
        if (body.checkoutType === 'single' && body.productId) {
          try {
            const notAnonPayPalOrder = await sendOrderOff(
              Number(body.productId),
              userId,
            );
            return Response.json(notAnonPayPalOrder, {
              status: 200,
              headers: corsHeaders,
            });
          } catch (error: any) {
            console.error(error);
            return Response.json(
              { error: `error: ${error.message}` },
              { status: 500, headers: corsHeaders },
            );
          }
        } else if (body.checkoutType === 'basket') {
          try {
            const paypalOrder = await sendOrderOff(userId);
            return Response.json(paypalOrder, {
              status: 200,
              headers: corsHeaders,
            });
          } catch (error: any) {
            return Response.json(
              { error: `error: ${error.message}` },
              { status: 500, headers: corsHeaders },
            );
          }
        } else {
          return Response.json(
            { error: 'error: Bad request.' },
            { status: 400, headers: corsHeaders },
          );
        }
      } else {
        if (body.checkoutType === 'single' && body.productId) {
          try {
            const anonPayPalOrder = await sendOrderOff(
              Number(body.productId),
            );
            return Response.json(anonPayPalOrder, {
              status: 200,
              headers: corsHeaders,
            });
          } catch (error: any) {
            console.error(error);
            return Response.json(
              { error: `error: ${error.message}` },
              { status: 500, headers: corsHeaders },
            );
          }
        } else {
          return Response.json(
            { error: 'error: Invalid checkout type' },
            { status: 400, headers: corsHeaders },
          );
        }
      }
    } catch (error: any) {
      console.error(error);
      return Response.json(
        { error: `error: ${error.message}` },
        { status: 500, headers: corsHeaders },
      );
    }
  }),
};