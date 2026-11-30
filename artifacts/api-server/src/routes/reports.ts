import { Router } from "express";
import { db } from "@workspace/db";
import { salesTable, saleItemsTable, productsTable, usersTable, debtsTable, expensesTable, stockMovementsTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";

const router = Router();

router.get("/dashboard", async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayEnd = new Date(yesterday);
    yesterdayEnd.setHours(23, 59, 59, 999);

    const [todaySalesResult] = await db
      .select({
        totalSales: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
        cashTotal: sql<number>`coalesce(sum(case when ${salesTable.paymentType} in ('naqd','aralash') then coalesce(${salesTable.cashAmount}::numeric, ${salesTable.totalAmount}::numeric) else 0 end), 0)`,
        cardTotal: sql<number>`coalesce(sum(coalesce(${salesTable.cardAmount}::numeric, 0)), 0)`,
        clickTotal: sql<number>`coalesce(sum(coalesce(${salesTable.clickAmount}::numeric, 0)), 0)`,
      })
      .from(salesTable)
      .where(and(gte(salesTable.createdAt, today), lte(salesTable.createdAt, todayEnd), eq(salesTable.status, "completed")));

    // Today's profit from sale items
    const [todayProfitResult] = await db
      .select({
        profit: sql<number>`coalesce(sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.purchasePrice}::numeric) * ${saleItemsTable.quantity}::numeric), 0)`,
      })
      .from(saleItemsTable)
      .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
      .where(and(gte(salesTable.createdAt, today), lte(salesTable.createdAt, todayEnd), eq(salesTable.status, "completed")));

    // Yesterday's sales and profit
    const [yesterdaySalesResult] = await db
      .select({
        totalSales: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
      })
      .from(salesTable)
      .where(and(gte(salesTable.createdAt, yesterday), lte(salesTable.createdAt, yesterdayEnd), eq(salesTable.status, "completed")));

    const [yesterdayProfitResult] = await db
      .select({
        profit: sql<number>`coalesce(sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.purchasePrice}::numeric) * ${saleItemsTable.quantity}::numeric), 0)`,
      })
      .from(saleItemsTable)
      .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
      .where(and(gte(salesTable.createdAt, yesterday), lte(salesTable.createdAt, yesterdayEnd), eq(salesTable.status, "completed")));

    const [totalProducts] = await db
      .select({ count: sql<number>`count(*)` })
      .from(productsTable)
      .where(eq(productsTable.isActive, true));

    const [lowStock] = await db
      .select({ count: sql<number>`count(*)` })
      .from(productsTable)
      .where(sql`${productsTable.quantity}::numeric <= ${productsTable.lowStockThreshold}::numeric AND ${productsTable.isActive} = true`);

    const [totalDebt] = await db
      .select({ total: sql<number>`coalesce(sum(${debtsTable.remainingAmount}::numeric), 0)` })
      .from(debtsTable)
      .where(eq(debtsTable.status, "active"));

    // Top products (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const topProducts = await db
      .select({
        productId: saleItemsTable.productId,
        productName: productsTable.name,
        quantitySold: sql<number>`sum(${saleItemsTable.quantity}::numeric)`,
        totalRevenue: sql<number>`sum(${saleItemsTable.total}::numeric)`,
        totalProfit: sql<number>`sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.purchasePrice}::numeric) * ${saleItemsTable.quantity}::numeric)`,
      })
      .from(saleItemsTable)
      .innerJoin(productsTable, eq(saleItemsTable.productId, productsTable.id))
      .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
      .where(and(gte(salesTable.createdAt, thirtyDaysAgo), eq(salesTable.status, "completed")))
      .groupBy(saleItemsTable.productId, productsTable.name)
      .orderBy(sql`sum(${saleItemsTable.quantity}::numeric) desc`)
      .limit(5);

    // Recent sales
    const recentSales = await db
      .select({
        id: salesTable.id,
        receiptNumber: salesTable.receiptNumber,
        sellerId: salesTable.sellerId,
        sellerName: usersTable.fullName,
        totalAmount: salesTable.totalAmount,
        discountAmount: salesTable.discountAmount,
        paymentType: salesTable.paymentType,
        cashAmount: salesTable.cashAmount,
        cardAmount: salesTable.cardAmount,
        clickAmount: salesTable.clickAmount,
        debtAmount: salesTable.debtAmount,
        status: salesTable.status,
        createdAt: salesTable.createdAt,
      })
      .from(salesTable)
      .leftJoin(usersTable, eq(salesTable.sellerId, usersTable.id))
      .orderBy(sql`${salesTable.createdAt} desc`)
      .limit(10);

    // Weekly chart
    const weeklyChartRaw = await db.execute(sql`
      SELECT 
        DATE(created_at) as date,
        COALESCE(SUM(total_amount::numeric), 0) as sales,
        0 as profit,
        COUNT(*) as count
      FROM sales
      WHERE created_at >= NOW() - INTERVAL '7 days' AND status = 'completed'
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `);

    const weeklyChartRows = Array.isArray(weeklyChartRaw) ? weeklyChartRaw : (weeklyChartRaw as any).rows ?? [];

    return res.json({
      todaySales: parseFloat(String(todaySalesResult?.totalSales || 0)),
      todayProfit: parseFloat(String(todayProfitResult?.profit || 0)),
      yesterdaySales: parseFloat(String(yesterdaySalesResult?.totalSales || 0)),
      yesterdayProfit: parseFloat(String(yesterdayProfitResult?.profit || 0)),
      totalProducts: parseInt(String(totalProducts?.count || 0)),
      lowStockCount: parseInt(String(lowStock?.count || 0)),
      totalDebt: parseFloat(String(totalDebt?.total || 0)),
      todayCash: parseFloat(String(todaySalesResult?.cashTotal || 0)),
      todayCard: parseFloat(String(todaySalesResult?.cardTotal || 0)),
      todayClick: parseFloat(String(todaySalesResult?.clickTotal || 0)),
      topProducts: topProducts.map(p => ({
        ...p,
        quantitySold: parseFloat(String(p.quantitySold || 0)),
        totalRevenue: parseFloat(String(p.totalRevenue || 0)),
        totalProfit: parseFloat(String(p.totalProfit || 0)),
      })),
      recentSales: recentSales.map(s => ({
        ...s,
        totalAmount: parseFloat(s.totalAmount),
        discountAmount: parseFloat(s.discountAmount),
        cashAmount: s.cashAmount ? parseFloat(s.cashAmount) : null,
        cardAmount: s.cardAmount ? parseFloat(s.cardAmount) : null,
        clickAmount: s.clickAmount ? parseFloat(s.clickAmount) : null,
        debtAmount: s.debtAmount ? parseFloat(s.debtAmount) : null,
        createdAt: s.createdAt.toISOString(),
      })),
      weeklyChart: weeklyChartRows.map((r: any) => ({
        date: r.date,
        sales: parseFloat(String(r.sales || 0)),
        profit: 0,
        count: parseInt(String(r.count || 0)),
      })),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/sales-by-period", async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const from = dateFrom ? new Date(dateFrom as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = dateTo ? new Date(dateTo as string + "T23:59:59") : new Date();

    const resultRaw = await db.execute(sql`
      SELECT 
        DATE(created_at) as date,
        COALESCE(SUM(total_amount::numeric), 0) as sales,
        0 as profit,
        COUNT(*) as count
      FROM sales
      WHERE created_at >= ${from} AND created_at <= ${to} AND status = 'completed'
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `);

    const result = Array.isArray(resultRaw) ? resultRaw : (resultRaw as any).rows ?? [];

    return res.json(result.map((r: any) => ({
      date: r.date,
      sales: parseFloat(String(r.sales || 0)),
      profit: 0,
      count: parseInt(String(r.count || 0)),
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/top-products", async (req, res) => {
  try {
    const { limit, dateFrom, dateTo } = req.query;
    const lim = parseInt(limit as string || "10");
    const conditions = [eq(salesTable.status, "completed")];
    if (dateFrom) conditions.push(gte(salesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(salesTable.createdAt, new Date(dateTo as string + "T23:59:59")));

    const products = await db
      .select({
        productId: saleItemsTable.productId,
        productName: productsTable.name,
        quantitySold: sql<number>`sum(${saleItemsTable.quantity}::numeric)`,
        totalRevenue: sql<number>`sum(${saleItemsTable.total}::numeric)`,
        totalProfit: sql<number>`sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.purchasePrice}::numeric) * ${saleItemsTable.quantity}::numeric)`,
      })
      .from(saleItemsTable)
      .innerJoin(productsTable, eq(saleItemsTable.productId, productsTable.id))
      .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
      .where(and(...conditions))
      .groupBy(saleItemsTable.productId, productsTable.name)
      .orderBy(sql`sum(${saleItemsTable.total}::numeric) desc`)
      .limit(lim);

    return res.json(products.map(p => ({
      ...p,
      quantitySold: parseFloat(String(p.quantitySold || 0)),
      totalRevenue: parseFloat(String(p.totalRevenue || 0)),
      totalProfit: parseFloat(String(p.totalProfit || 0)),
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/sales-by-seller", async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const conditions = [eq(salesTable.status, "completed")];
    if (dateFrom) conditions.push(gte(salesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(salesTable.createdAt, new Date(dateTo as string + "T23:59:59")));

    const result = await db
      .select({
        sellerId: salesTable.sellerId,
        sellerName: usersTable.fullName,
        salesCount: sql<number>`count(${salesTable.id})`,
        totalRevenue: sql<number>`sum(${salesTable.totalAmount}::numeric)`,
        totalProfit: sql<number>`coalesce(sum(si.profit), 0)`,
      })
      .from(salesTable)
      .leftJoin(usersTable, eq(salesTable.sellerId, usersTable.id))
      .leftJoin(
        db.select({
          saleId: saleItemsTable.saleId,
          profit: sql<number>`sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.purchasePrice}::numeric) * ${saleItemsTable.quantity}::numeric)`.as("profit"),
        }).from(saleItemsTable).groupBy(saleItemsTable.saleId).as("si"),
        eq(salesTable.id, sql`si.sale_id`)
      )
      .where(and(...conditions))
      .groupBy(salesTable.sellerId, usersTable.fullName)
      .orderBy(sql`sum(${salesTable.totalAmount}::numeric) desc`);

    return res.json(result.map(r => ({
      ...r,
      salesCount: parseInt(String(r.salesCount || 0)),
      totalRevenue: parseFloat(String(r.totalRevenue || 0)),
      totalProfit: parseFloat(String(r.totalProfit || 0)),
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/profit-loss", async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const conditions = [eq(salesTable.status, "completed")];
    if (dateFrom) conditions.push(gte(salesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(salesTable.createdAt, new Date(dateTo as string + "T23:59:59")));

    const expConditions = [];
    if (dateFrom) expConditions.push(gte(expensesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) expConditions.push(lte(expensesTable.createdAt, new Date(dateTo as string + "T23:59:59")));

    const [salesResult] = await db
      .select({
        totalRevenue: sql<number>`coalesce(sum(${salesTable.totalAmount}::numeric), 0)`,
        salesCount: sql<number>`count(${salesTable.id})`,
      })
      .from(salesTable)
      .where(and(...conditions));

    const [profitResult] = await db
      .select({
        totalCost: sql<number>`coalesce(sum(${saleItemsTable.purchasePrice}::numeric * ${saleItemsTable.quantity}::numeric), 0)`,
        totalProfit: sql<number>`coalesce(sum((${saleItemsTable.unitPrice}::numeric - ${saleItemsTable.purchasePrice}::numeric) * ${saleItemsTable.quantity}::numeric), 0)`,
      })
      .from(saleItemsTable)
      .innerJoin(salesTable, eq(saleItemsTable.saleId, salesTable.id))
      .where(and(...conditions));

    const [expResult] = await db
      .select({ totalExpenses: sql<number>`coalesce(sum(${expensesTable.amount}::numeric), 0)` })
      .from(expensesTable)
      .where(expConditions.length > 0 ? and(...expConditions) : undefined);

    const totalRevenue = parseFloat(String(salesResult?.totalRevenue || 0));
    const totalCost = parseFloat(String(profitResult?.totalCost || 0));
    const totalProfit = parseFloat(String(profitResult?.totalProfit || 0));
    const totalExpenses = parseFloat(String(expResult?.totalExpenses || 0));

    return res.json({
      totalRevenue,
      totalCost,
      totalProfit,
      totalExpenses,
      netProfit: totalProfit - totalExpenses,
      salesCount: parseInt(String(salesResult?.salesCount || 0)),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

router.get("/payment-breakdown", async (req, res) => {
  try {
    const { dateFrom, dateTo } = req.query;
    const conditions = [eq(salesTable.status, "completed")];
    if (dateFrom) conditions.push(gte(salesTable.createdAt, new Date(dateFrom as string)));
    if (dateTo) conditions.push(lte(salesTable.createdAt, new Date(dateTo as string + "T23:59:59")));

    const [result] = await db
      .select({
        cash: sql<number>`coalesce(sum(coalesce(${salesTable.cashAmount}::numeric, case when ${salesTable.paymentType} = 'naqd' then ${salesTable.totalAmount}::numeric else 0 end)), 0)`,
        card: sql<number>`coalesce(sum(coalesce(${salesTable.cardAmount}::numeric, case when ${salesTable.paymentType} = 'karta' then ${salesTable.totalAmount}::numeric else 0 end)), 0)`,
        click: sql<number>`coalesce(sum(coalesce(${salesTable.clickAmount}::numeric, case when ${salesTable.paymentType} = 'click' then ${salesTable.totalAmount}::numeric else 0 end)), 0)`,
        debt: sql<number>`coalesce(sum(coalesce(${salesTable.debtAmount}::numeric, case when ${salesTable.paymentType} = 'qarz' then ${salesTable.totalAmount}::numeric else 0 end)), 0)`,
      })
      .from(salesTable)
      .where(and(...conditions));

    return res.json({
      cash: parseFloat(String(result?.cash || 0)),
      card: parseFloat(String(result?.card || 0)),
      click: parseFloat(String(result?.click || 0)),
      debt: parseFloat(String(result?.debt || 0)),
    });
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;
