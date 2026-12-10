import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { MongooseModule, MongooseModuleOptions } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/user.module';
import { OrganizationModule } from './organization/organization.module';
import { StorageModule } from './storage/storage.module';
import { SharedModule } from './shared/shared.module';
import { EditorialModule } from './editorial/editorial.module';
import { CompanyModule } from './company/company.module';
import { BrandModule } from './brand/brand.module';
import { AgentConfigModule } from './agent-config/agent-config.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    EventEmitterModule.forRoot(),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService): MongooseModuleOptions => ({
        uri: configService.get<string>('MONGO_URI') || process.env.MONGO_URI,
      }),
    }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN },
    }),
    UsersModule,
    AuthModule,
    EditorialModule,
    OrganizationModule,
    CompanyModule,
    BrandModule,
    StorageModule,
    SharedModule,
    AgentConfigModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [AppService], // { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
