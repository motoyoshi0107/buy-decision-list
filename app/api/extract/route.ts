import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

    if (!url) {
      return NextResponse.json({ error: "URLが必要です" }, { status: 400 });
    }

    // URLからHTMLを取得
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // 商品名・イベント名を抽出
    let name = "";
    name = $('meta[property="og:title"]').attr('content') || 
           $('meta[name="twitter:title"]').attr('content') || 
           $('title').text() || 
           $('h1').first().text() || 
           "";

    // 開催日を抽出（日本語の日付パターンを検索）
    let date = "";
    const bodyText = $('body').text();
    
    // 日本語の日付パターンをマッチ
    const datePatterns = [
      /(\d{4})年(\d{1,2})月(\d{1,2})日/,
      /(\d{1,2})月(\d{1,2})日/,
      /(\d{4})\/(\d{1,2})\/(\d{1,2})/,
      /(\d{4})-(\d{1,2})-(\d{1,2})/
    ];

    for (const pattern of datePatterns) {
      const match = bodyText.match(pattern);
      if (match) {
        date = match[0];
        break;
      }
    }

    // 金額を抽出（円の表記を検索）
    let price: number | null = null;
    const pricePatterns = [
      /([0-9,]+)\s*円/g,
      /¥\s*([0-9,]+)/g,
      /￥\s*([0-9,]+)/g
    ];

    for (const pattern of pricePatterns) {
      const matches = bodyText.matchAll(pattern);
      for (const match of matches) {
        const priceStr = match[1].replace(/,/g, '');
        const priceNum = parseInt(priceStr);
        if (!isNaN(priceNum) && priceNum > 0) {
          price = priceNum;
          break;
        }
      }
      if (price) break;
    }

    // JSON-LDからの情報抽出も試行
    $('script[type="application/ld+json"]').each((_, element) => {
      try {
        const jsonLD = JSON.parse($(element).html() || '{}');
        
        // 名前
        if (!name && (jsonLD.name || jsonLD.headline)) {
          name = jsonLD.name || jsonLD.headline;
        }
        
        // 日付
        if (!date && (jsonLD.startDate || jsonLD.datePublished)) {
          const dateStr = jsonLD.startDate || jsonLD.datePublished;
          if (dateStr) {
            date = new Date(dateStr).toLocaleDateString('ja-JP');
          }
        }
        
        // 価格
        if (!price && jsonLD.offers && jsonLD.offers.price) {
          const priceNum = parseFloat(jsonLD.offers.price);
          if (!isNaN(priceNum)) {
            price = priceNum;
          }
        }
      } catch (e) {
        // JSON-LDの解析エラーは無視
      }
    });

    return NextResponse.json({
      name: name.trim(),
      date: date.trim(),
      price: price
    });

  } catch (error) {
    console.error("抽出エラー:", error);
    return NextResponse.json(
      { error: "URLからの情報抽出に失敗しました" }, 
      { status: 500 }
    );
  }
}